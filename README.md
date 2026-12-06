# Ticketera Restored

> Respaldo técnico del proyecto, generado el 2026-12-06.

Reimplementación restaurada de la ticketera Unifix con backend y frontend, PostgreSQL, colector de seguridad pfSense, Zabbix y Grafana. Versión de trabajo del proyecto de ticketera.

![Stack](https://img.shields.io/badge/stack-flask%20%7C%20flask-sqlalchemy%20%7C%20flask-cors%20%7C%20flask-login%20%7C%20flask-migrate-blue)

## Contenido

- [Arquitectura](#arquitectura)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Requisitos](#requisitos)
- [Despliegue](#despliegue)
- [Variables de entorno](#variables-de-entorno)
- [Operación](#operación)
- [Seguridad y datos excluidos](#seguridad-y-datos-excluidos)

## Arquitectura

| Servicio | Imagen / Build | Puertos | Depende de |
|---|---|---|---|
| `db` | `postgres:15-alpine` | 5432:5432 | — |
| `backend` | `build: ./backend` | 5001:5000 | db |
| `frontend` | `build: ./frontend` | 5173:80 | — |
| `pfsense-security-collector` | `build: ./backend` | — | db |
| `zabbix-db` | `postgres:15-alpine` | — | — |
| `zabbix-server` | `zabbix/zabbix-server-pgsql:latest` | 10051:10051 | zabbix-db, zabbix-java-gateway |
| `zabbix-web` | `zabbix/zabbix-web-nginx-pgsql:latest` | 8081:8080 | zabbix-server |
| `zabbix-java-gateway` | `zabbix/zabbix-java-gateway:latest` | 10052:10052 | — |
| `grafana` | `grafana/grafana:latest` | 3000:3000 | zabbix-web, db |

**Características principales**

- Backend y frontend de ticketera
- Colector de seguridad pfSense
- Zabbix y Grafana
- PostgreSQL 15

Archivos Compose incluidos: `docker-compose.yml`, `docker-compose.remote.yml`.

## Estructura del proyecto

```text
├── backend/  (6 archivos)
├── frontend/  (7 archivos)
├── grafana/  (3 archivos)
├── README.md
├── docker-compose.remote.yml
├── docker-compose.yml
```

## Requisitos

- Docker Engine 24 o superior
- Docker Compose v2 (`docker compose`)
- Acceso a las imágenes y registros utilizados por los servicios

## Despliegue

```bash
# 1. Preparar variables de entorno
# revisar y crear .env si el compose lo requiere

# 2. Levantar el stack
docker compose up -d

# 3. Verificar estado y logs
docker compose ps
docker compose logs -f --tail=100
```

## Variables de entorno

El proyecto no incluye un archivo `.env.example`. Revisar el compose para detectar variables requeridas.

## Operación

```bash
docker compose restart <servicio>   # reiniciar un servicio
docker compose pull && docker compose up -d   # actualizar imágenes
docker compose down                # detener el stack (conserva volúmenes)
```

## Seguridad y datos excluidos

Este repositorio fue preparado como respaldo de código y configuración. Se excluyeron deliberadamente:

- Bases de datos, dumps SQL, archivos SQLite y volúmenes de datos (`volumes/`, `db_data/`, `pgdata/`, etc.).
- Archivos `.env` reales, certificados, claves privadas y material criptográfico.
- Credenciales y secretos embebidos en archivos de configuración; los valores fueron reemplazados por `CHANGE_ME`.
- Directorios de runtime (`data/`, `uploads/`, `logs/`, `storage/`, `node_modules/`, artefactos de build).

Antes de desplegar, completar las variables en `.env` con las credenciales del entorno y rotar cualquier secreto que haya estado expuesto.

## Origen

- **Host:** `10.250.10.21`
- **Ruta original:** `/home/djeldres/ia/friendly/work/restored_project`
- **Fecha de respaldo:** 2026-12-06

---
_Respaldo técnico de proyecto interno. Todos los derechos reservados._
