# Plan Maestro de Referencia: Fases y Slices

> Documento de consulta rápida sobre **qué resuelve y qué objetivo cumple cada Slice** del roadmap (Backend + Frontend).

---

## Phase 3: Integración de Datos Reales e Infraestructura Institucional

### Slice 3.0 — Autorización Backend-Driven con CASL (`Completado`)
- **Objetivo:** Que el backend sea la única fuente de verdad de permisos.
- **Qué cumple:** En lugar de validar roles hardcodeados en la UI (`user.roles.includes('admin')`), el backend compila las capacidades del usuario con CASL (`CaslAbilityFactory`) y las envía empaquetadas en `/auth/login` y `/auth/me`. El frontend hidrata `@casl/ability` (`ability.can(...)`) para controlar rutas, sidebar y botones sin duplicar reglas de seguridad.

### Slice 3A — Limpieza de Prototipo, Extensiones de BD y Parser Seguro (`Completado`)
- **Objetivo:** Preparar el terreno técnico (entidades, formularios, validaciones y utilidades de parseo) antes de recibir e importar la nómina real del colegio.
- **Qué cumple:**
  - **3A.1:** Retira el flujo prototipo de horarios por materia (`Schedule`) y secciones (`Group`), y reemplaza `hours_per_day` obligatorio por carga horaria real (`weeklyHours`, `dedicationHours`).
  - **3A.2:** Extiende `User` (`sexo`), `Employee` (`religion`, `hireDateAvec`, `hireDateOfficial`, `academicTitleCode`, `postgraduateLevel` culminados) y `EmployeePeriodAssignment` (`cargoCode`, `educationLevelCode`, `categorySystem`, `categorySchool`).
  - **3A.3:** Endurece `excel-parser.util.ts` para soportar cédulas `V-` y `E-` sin sobrescribir extranjeros como `V-`, proteger fechas inválidas (`00/00/0000` -> `null`) y separar nombres/apellidos compuestos (`/\s{2,}/`).

### Slice 3B — Diccionarios Editables AVEC (`AvecCatalog` CRUD)
- **Objetivo:** Evitar nombres de cargos, títulos o niveles educativos quemados en código cuando cambien o lleguen códigos nuevos desde la nómina AVEC.
- **Qué cumple:** Crea una tabla editable en BD (`avec_catalogs`) para **Cargos** (`DIR`, `DOC-III`, `PSI`, `CDEM`, etc.), **Niveles Educativos** (`EI`, `EDP`, `EIP`, `EMG`, `TODAS`, etc.) y **Títulos Académicos** (`LEM`, `LEI`, `PG`, etc.) con etiqueta Masculina / Femenina (según `User.sexo`) y bandera `isVerified` para que Administración apruebe códigos nuevos auto-descubiertos.

### Slice 3C — Configuración Institucional en BD (`InstitutionSettings` CRUD)
- **Objetivo:** Eliminar datos institucionales hardcodeados de código/reportes y centralizarlos en un panel editable para Administración.
- **Qué cumple:** Almacena en BD el membrete oficial del plantel (nombre legal, código plantel `PD01022023`, código AVEC `230032`, RIF `J-09004532-5`, teléfonos, dirección, correo), los dos firmantes oficiales (Directora y Rector Administrativo), el monto de Beneficio de Alimentación y la política de salario oficial ante discrepancias (`PLANTEL` vs. `SISTEMA`).

### Slice 3D — Nómina Mensual (`PayrollImport` & `PayrollSnapshot`) e Importador `.xls` Real
- **Objetivo:** Importar los archivos `.xls` oficiales de nómina (Docente, Administrativo y Obrero) de forma segura, atómica y sin sobrescribir datos históricos.
- **Qué cumple:**
  - Lee `.xls` directo con SheetJS (omitiendo `VACANTE` / `V-0` sin desactivar empleados ausentes de un lote parcial).
  - Guarda el historial salarial mensual en `PayrollSnapshot` (sueldo clasificación/sistema/plantel, primas, deducciones `SSO`/`RPE`/`FAOV`, bruto y neto) protegido con `{ select: false }` y `@ApiHideProperty()`.
  - Auto-crea códigos desconocidos en `avec_catalogs` con `isVerified: false` y reporta discrepancias `Plantel vs. SISTEMA`.
  - Retira definitivamente el generador prototipo `seedActivities` (`D-05`).

### Slice 3E — Alertas Administrativas (Campanita)
- **Objetivo:** Dar visibilidad inmediata a los administradores cuando algo requiere revisión tras una carga de nómina.
- **Qué cumple:** Endpoint `GET /notifications/admin-alerts` + campanita en UI avisando si hay códigos `isVerified = false` en `avec_catalogs`, discrepancias pendientes en el último `PayrollImport`, o datos incompletos en `InstitutionSettings`.

---

## Phase 4: Plantillas Oficiales 1-a-1 y Recibos de Pago

### Slice 4A — Constancia de Trabajo 1-a-1 (`modelo de constancia de trabajo.pdf`) y Carnet Permanente
- **Objetivo:** Que la Constancia de Trabajo generada por el sistema sea fiel al documento oficial del Colegio Santísimo Salvador y que el Carnet Digital no invalide carnets impresos.
- **Qué cumple:**
  - Doble logo oficial (Santísimo Salvador + AVEC) + membrete y firmantes desde `InstitutionSettings`.
  - 3 redacciones según `EmployeeType` (`DOCENTE`, `ADMINISTRATIVO`, `OBRERO`) + inflexión M/F + desglose salarial tabular desde `PayrollSnapshot` (`Bs. 1.000,00`, omitiendo primas en `0.00`).
  - Bloqueo si el cargo no está verificado (`isVerified === false`) o faltan datos institucionales.
  - Carnet Digital Permanente (`SS-EDID:v1:...`): token estable con solo identidad inmutable para poder imprimir/plastificar una sola vez sin cambiar el QR al cambiar de cargo.

### Slice 4B — Recibos de Pago Mensuales (`RECIBO_PAGO`) + Verificación Final Responsive
- **Objetivo:** Emitir comprobantes de pago mensuales con respaldo criptográfico QR y validar el diseño completo.
- **Qué cumple:** Plantilla `pdfmake` de recibo mensual reutilizando `PayrollSnapshot` (asignaciones, deducciones `SSO`/`RPE`/`FAOV` y neto), más revisión final multi-resolución (móvil/tablet/laptop/desktop).

---

## Phase 5: Despliegue a Producción (`Deployment`)
- **Objetivo:** Publicar la plataforma de forma segura y estable en la nube.
- **Qué cumple:** `Dockerfile`, migraciones TypeORM formales (retirar `synchronize: true`), variables y validación estricta de secretos (`QR_SECRET_KEY`, `JWT_SECRET`, Turnstile), protección CSRF cross-domain, despliegue Frontend (Vercel / Cloudflare Pages) + Backend (Render) + PostgreSQL (**Neon**), y decisión final sobre la entidad en desuso `Group`.

---

## Phase 6: Módulo de Inventarios Institucionales (`Inventarios CSS 2026` — Asignado a Compañero)
- **Objetivo:** Incorporar la gestión y auditoría física de bienes e inventarios del colegio usando la nomenclatura `CSS-<Edificio>.<Piso>.<Artículo>.<Área>`.
- **Qué cumple:**
  - **6A:** Catálogos (`Building`, `Floor`, `AssetArticleType`, `AreaCode`) y modelos `InventoryAsset` / `InventoryAudit` (`Planilla`).
  - **6B:** Parser resiliente para los Excel institucionales reales (cabeceras con offset, forward-fill de edificio/piso/área y notas multipárrafo).
  - **6C:** Vistas, filtros de estado (`Fuera de Servicio`) y reportes de auditoría en PDF/Excel.
