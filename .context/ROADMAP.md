# ROADMAP.md — Project Backlog & Technical Debt

> Last updated: 2026-11-01
> Scope: Both projects (Backend + Frontend)

---

## Debt Tag Legend

| Tag | Meaning |
|-----|---------|
| `prototype-ok` | Acceptable now, remove before production |
| `fix-now` | Should fix in next milestone |
| `pre-student-blocker` | MUST resolve before student module |
| `remove-on-real-data` | Remove when real XLS/API data arrives |
| `defer` | Low priority, document but don't fix yet |

---

## Backend Debt

| ID | Description | Tag | Notes |
|----|-------------|-----|-------|
| D-01 | `synchronize: true` — no migrations | `prototype-ok` | Migrate to migrations before production |
| D-02 | Default crypto secret fallback | `prototype-ok` | Set QR_SECRET_KEY in production env |
| D-03 | JWT returned in JSON body + cookie | `resolved` | Token stripped from response body across login and /auth/me (cookie only). Strict allowlist projection (toSafeUser) & universal { select: false } sensitive columns |
| D-04 | Test/private routes in controller | `resolved` | Removed /private* test routes from auth.controller |
| D-05 | Prototype seedActivities generator in production service | `resolved` | Verificado en Slice 3D: método `seedActivities` y endpoint `POST /:id/seed-activities` ya no existen en `EmpleadosService` / `EmpleadosController`. |
| D-07 | God service (`empleados.service.ts`, originally 788 lines) | `resolved` | Decomposed into `services/empleados.service.ts` (CRUD), `services/constancia.service.ts`, `services/excel-upload.service.ts`, and `utils/excel-parser.util.ts` without barrel wrappers |
| D-09 | Orchestration + PDF generation entangled in employee CRUD | `resolved` | Extracted `ConstanciaService` to isolate pdfmake document definitions, cryptographic QR seal issuance, and employer signatory metadata out of `empleados.service.ts` |
| D-10 | `exports: [EmpleadosModule]` self-export | `resolved` | Cleaned exports array in EmpleadosModule |
| D-11 | No unit tests (0 spec files) | `resolved` | 27 test suites, 180 unit & Supertest integration tests (100% passing) |
| D-12 | No migrations despite config | `prototype-ok` | Deferred until schema final |
| D-13 | Misleading docs (explanation.md) | `fix-now` | Update or archive |
| D-17 | Firmas institucionales fijas (Directora/Director y Rector/Rectora Administrativo) | `resolved` | Todas las constancias resuelven automáticamente desde la BD a los empleados activos con cargo Director/Directora (`Prof. Sussy Margarita Morales`) y Rector/Rectora Administrativo (`Lcdo. Ronald Medina`) e imprimen doble firma en el PDF; `issuedByUserId` / `issuedByName` registra al usuario/admin real que emitió el comprobante para control y auditoría. |
| D-20 | No Dockerfile | `fix-now` | Create for Render deploy |
| D-26 | `as any` casts in start_date | `resolved` | Removed redundant casts in seed.service.ts |
| D-27 | bcrypt.hashSync in request path | `resolved` | Migrated to async await bcrypt.hash() across all services and seeders |
| D-28 | Excel upload executes N+1 queries without atomic transaction | `resolved` | Wrapped `uploadFile` batch processing in `dataSource.transaction`. Rolls back all user/employee mutations atomically on any row error; returns original fileName for client feedback |
| D-29 | Direct generic Repository injection instead of custom repository classes | `resolved` | Implemented custom `AcademicPeriodsRepository`, `EmployeeRepository`, `EmployeePeriodAssignmentRepository`, `UserRepository`, and `DocumentVerificationRepository` extending `Repository<T>` in Phase 2 |
| D-30 | Swagger at /api conflicts | `resolved` | Mounted at /docs in main.ts |
| D-36 | Trayectoria Laboral Escolar / Historial de Cargos Institucionales (Job/Academic Position History) | `resolved` | Implemented normalized `employee_period_assignments` table tied to `academic_periods` + `EmployeeType` (`DOCENTE`, `ADMINISTRATIVO`, `OBRERO`) via shared `EmployeeUpsertService` in Phase 2 |
| D-37 | Auto-Mapping de Columnas adaptado a Plantilla XLS/CSV Oficial del Colegio | `resolved` | Actualizado en Slice 3D: auto-mapeo nativo de cabeceras reales AVEC tanto en `AdminColumnMappingModal.tsx` como en `resolveAvecAutoMapping` (`excel-parser.util.ts`). |
| D-41 | DeprecationWarning `pg@9.0`: `client.query()` concurrente en `activity-service` | `resolved` | Refactorizado `logMany` para inserción en lote (`save(activities)`) con una sola consulta `findOneBy`, eliminando concurrencia sobre socket de `pg`. |
| D-42 | Formato de Período Escolar Oficial ("Año Escolar") en Constancias y Períodos | `resolved` | Implemented `AcademicPeriod` ("Septiembre 2026 - Julio 2027") across `ConstanciaService`, `DigitalIDCard`, and period selectors in Phase 2 |

---

## Frontend Debt

| ID | Description | Tag | Notes |
|----|-------------|-----|-------|
| D-08 | Dual axios instances | `resolved` | Centralized to src/api/client.ts |
| D-21 | authStatus always "checking" on reload | `prototype-ok` | Acceptable UX for now |
| D-22 | RegisterAction in wrong layer | `resolved` | Centralized to authApi.register() in src/api/auth.api.ts |
| D-23 | 4 QR libraries | `defer` | All kept (3 purposes) |
| D-25 | Very new majors (React 19, Vite 8) | `monitor` | Watch for breakage |
| D-31 | Missing backward navigation / return button in Edit Employee flow | `resolved` | Added return controls and back arrows in edit/register views |
| D-32 | Comprehensive responsive design deficit: UI adapted solely for mobile, missing desktop & tablet adaptations across all pages | `resolved` | Validated iteratively across mobile/tablet/laptop/desktop during Phase 2; final post-Phase 4 regression check scheduled after templates & new UI |
| D-33 | Paginated API Response Zod Schemas | `resolved` | Adapt frontend Zod schemas in `src/schemas/` to handle structured paginated wrapper (`{ data: T[], total, page, totalPages }`) for `/empleados` and `/documents` |

---

## God Pattern Inventory

### Backend
| File | Lines | Decomposition Plan |
|------|-------|-------------------|
| `empleados.service.ts` | 788 | `resolved`: Split into `services/empleados.service.ts`, `services/constancia.service.ts`, `services/excel-upload.service.ts`, `utils/excel-parser.util.ts` |

### Frontend Hooks
| File | Lines | Decomposition Plan |
|------|-------|-------------------|
| `useAdminEmployees.ts` | 158 | Split into query, filters, mutations |
| `useWorkerConstancias.ts` | 143 | Split into comprobantes, dialog, remove mock |
| `useAdminConstancias.ts` | 102 | Split into admin comprobantes, stats |

### Frontend Pages
| File | Lines | Decomposition Plan |
|------|-------|-------------------|
| `AdministracionPage.tsx` | 383 | Extract modal controllers |
| `VerificarDocumentoPage.tsx` | 389 | Extract useVerification, useClipboardPaste |
| `AdminConstanciasPage.tsx` | 266 | Extract upload flow controller |
| `LoginPage.tsx` | ~350 | Extract turnstile hook |

---

## Feature Specs

| Spec | File | Cross-Repo |
|------|------|------------|
| Employee Management | `.context/SPEC-employee-management.md` | Yes (backend + frontend) |
| Document Generation | `.context/SPEC-document-generation.md` | Yes (backend + frontend) |
| Backend Test Suite Inventory | `.context/TEST_SUITE_INVENTORY.md` | Backend (Jest/Supertest Reference) |

**Rule:** Read the relevant SPEC file before implementing feature-related changes.

---

## Feature Backlog

### Phase 1: Core Stabilization (Completed)

- [x] Fix D-03: Remove JWT from response body & enforce allowlist projection (`toSafeUser`)
- [x] Fix D-04: Remove test routes from controller
- [x] Fix D-10: Remove invalid module export
- [x] Fix D-26: Add proper types for start_date (Removed redundant as any in seed.service.ts)
- [x] Fix D-30: Move Swagger to /docs
- [x] Fix D-08: Consolidate axios instances (Resolved in src/api/client.ts)
- [x] Fix D-22: Move RegisterAction to correct layer (Resolved in src/api/auth.api.ts)
- [x] Fix D-31: Add backward options/arrows in Edit Employee and Profile flows (Resolved in frontend)
- [x] Fix D-33: Adapt frontend Zod schemas (`src/schemas/`) to handle structured paginated wrapper (`{ data: T[], total, page, totalPages }`) for `/empleados` and `/documents`
- [x] Dynamic Documents & Queries: Endpoints `/documents` and `/documents/recipient/:id` wired to real PostgreSQL server-side queries with pagination, text search (`recipientName`/`recipientIdentifier` and `issuedByName`), filters (`status`, `documentType`), and date ranges (`from`/`to`)
- [x] Dynamic Document Naming & Metadata: Standardized document title and download file naming convention `<Tipo de Doc> (<Dia Mes Año>) - <Nombre Destinatario> <Cedula Parseada>` across pdfmake reports, backend Content-Disposition headers, and client programmatic downloads
- [x] Fix D-11: Bootstrap backend test infrastructure (27 Jest & Supertest suites, 180 tests covering Crypto, Documents, Turnstile, Auth, Roles, Cookies, Employees soft-delete/carnet/schedules/reports/pagination/Excel)
- [x] Standalone Seeder CLI: Deterministic canonical data (`satisfies EntityData<T>`), CLI script `bun run seed`, schema drift tripwires, and null-safe unique column constraints
- [x] Auth Endpoint Refactoring: Standardized `/auth/check-status` to `/auth/me` without sliding cookie renewal, synced with frontend `auth.api.ts`
- [x] Universal Sensitive Column Rule: Enforced `{ select: false }` and omitted `@ApiProperty` on internal security/audit fields across entities
- [x] Bootstrap frontend test infrastructure (Full 7-Phase Vitest test suite completed: 123 tests across 16 files covering schemas, formatters with Gregorian/leap-year handling, Zustand stores, query hooks, QR decoders, and RoleGuard)
- [x] Fix D-32: Adapt platform UI for desktop/tablet screens (currently mobile-only focused)

### Phase 2: Architecture Cleanup & Historical Foundations (Next Milestone)

- [x] Fix D-07: Decompose `empleados.service.ts` (788 lines -> `services/empleados.service.ts`, `services/constancia.service.ts`, `services/excel-upload.service.ts`, `utils/excel-parser.util.ts`)
- [x] Fix D-27: Change bcrypt.hashSync to async (Fully verified across auth, empleados, and seeders)
- [x] Fix D-28: Add atomic transaction (`dataSource.transaction` / `QueryRunner`) and bulk optimization to Excel `uploadFile`
- [x] Fix D-29: Create custom repository classes extending `Repository<T>` for domain queries (aligned with D-07 decomposition)
- [x] Fix D-09: Extract `ConstanciaService` (isolate pdfmake reports and cryptographic QR seal issuance from employee CRUD)
- [x] Implement `AcademicPeriod` entity (`Año Escolar`, e.g. `"Septiembre 2025 - Julio 2026"`) to historically bind `schedules`, `groups`, and career/position history (`D-36`) (Advanced from Phase 6 to establish clean relational foundations before real XLS data arrival):
  - [x] Backend: Define `AcademicPeriod` entity (`id`, `label` e.g. `"Septiembre 2025 - Julio 2026"`, `startDate`, `endDate`, `isActive`) and seed canonical school years (`D-42`). *(Note: Monthly payroll/payment periods remain simple point-in-time metadata strings/dates and do NOT require a dedicated DB entity table)*
  - [x] Backend: Refactor `ConstanciaService` / `DocumentsService` period matching to distinguish `"año escolar"` (`AcademicPeriod` for constancias de trabajo) vs monthly (`YYYY-MM` / `"Octubre 2026"` for payroll receipts)
  - [x] Phase 2 QA Hardening: Renovación automática de cookie JWT tras cambio de contraseña propio (`tokenVersion`), error `400` en contraseña actual incorrecta (sin expulsar sesión) y cargos históricos variados en `EmployeeSeeder` (`periods.previous`)

### Phase 3: Real Data Integration & Institutional Foundations

> **Regla operativa de ejecución:** Cada slice (3A, 3B, 3C, 3D, 3E) se implementa en turnos acotados de **máximo 4 archivos** y manteniendo servicios modulares (~200 líneas, dividiendo en `services/` si excede).

#### Pre-condiciones de Validación con el Colegio (Paralelo al inicio de Phase 3)
- [x] Mover archivos reales confidenciales fuera de `Servicio_Comunitario_Frontend/public/docs/` a `docs/` (ignorado en `.gitignore`)
- [ ] Solicitar archivos `.xls` equivalentes de nómina **Administrativo** y **Obrero** (validar si existen nóminas separadas por tipo de personal, columnas exactas, códigos de cargo y cómo deben reflejar/cruzar roles administrativos o promociones entre Docente ↔ Administrativo respecto a los Excel cargados)
- [ ] Confirmar con Secretaría/RR.HH.: (a) significado operativo exacto de `Horas dedicación`, (b) nombres oficiales de los 5 cargos `isVerified=false` (`PSI`, `CDEM`, `CDE`, `CPD`, `CC`), (c) fuente oficial `PLANTEL` vs. `SISTEMA` ante discrepancias, y (d) si `Beneficio de Alimentación` es único o diferenciado por `EmployeeType`
- [x] Renombrar `ValidRoles.superUser` (`'super-user'`) -> `ValidRoles.superAdmin` (`'super-admin'`) en BD/tokens/guards/frontend (`CaslAbilityFactory`, `UserRoleGuard`, seeder canónico y clientes CASL)
- [ ] **Diseño futuro de roles CASL (al habilitar Phase 7 — Estudiantes/Representantes):** Mantener/redefinir `ValidRoles.user` como cuenta base mínima de autenticación, introducir `ValidRoles.employee` otorgándole vía `CaslAbilityFactory` todos los permisos actuales del personal no-admin (endpoints/vistas de empleados y constancias propias), y derivar subroles más restringidos (`student`, `representative`) desde `user` sin acceso a módulos de personal
- [x] **Slice 3.0 (Completado): Autorización Centralizada Backend-Driven con CASL (`@casl/ability`)**
- [x] **3.0.1 — Motor Único de Políticas (`CaslModule` & `CaslAbilityFactory`):**
  - [x] Instalar `@casl/ability` y centralizar en `CaslAbilityFactory` toda la matriz de roles, herencia (`super-admin` → `admin` → `user`), permisos por recurso (`Employee`, `AcademicPeriod`, `Document`, `User`, `Seed`) y reglas por propiedad/condición (`userId === user.id`, `recipientId === user.id`, protección `super-admin`)
  - [x] Reemplazar chequeos dispersos (`@Auth(...)`, `assertSelfOrAdmin`, validación de propietario en `DocumentsService.revokeDocument`, protección de `super-admin`) por `@Authorize(...)` / `@CheckPolicies(...)` + `PoliciesGuard`
- [x] **3.0.2 — Contrato Backend → Frontend sin Duplicación de Reglas (`packRules`):**
  - [x] Exportar las reglas compiladas del usuario autenticado (`packRules(ability.rules)`) dentro del response de `/auth/login`, `/auth/me`, `/auth/me/employee` y self-update para que el backend sea la única fuente de verdad de accesos y el frontend hidrate capacidades dinámicamente

#### Slice 3A (Completado): Limpieza de Prototipo, Extensiones Base de Datos y Parser Seguro
- [x] **3A.1 — Retiro de `Schedule`, desacople de `Group` y limpieza de jornada prototipo:**
  - [x] Retirar `Schedule` del flujo de empleados/períodos (controladores/DTOs/mappers/seeders); sustituir `hours_per_day` obligatorio por `weeklyHours` (`numeric(5,2)`) y `dedicationHours` (`numeric(5,2)`) decimales, dejando `work_time`, `work_schedule` y `hours_per_day` opcionales/nullable hasta validar Administrativo y Obrero
  - [x] Dejar **`Group`** fuera de uso (sin exposición ni obligatoriedad en flujos activos, pero sin borrar su tabla/entidad aún para re-evaluarlo al cierre de Phase 5)
- [x] **3A.2 — Extensión de entidades núcleo (`User`, `Employee`, `EmployeePeriodAssignment`):**
  - [x] `User`: agregar `sexo` (`'M' | 'F'`, nullable para transición) para inflexión de género en cargos y perfil
  - [x] `Employee`: agregar datos vigentes sobrescribibles `religion` (nullable), `hireDateAvec`, `hireDateOfficial`, y **solo educación completada vigente** (`academicTitleCode`, `postgraduateLevel`, que se sobrescribe automáticamente cuando AVEC refleje un nuevo título; **omitir** estudios en curso como `Carrera que esta estudiando`, `Lapso`, `Cuenta Bancaria` y `Estado Civil`)
  - [x] `EmployeePeriodAssignment`: agregar `cargoCode`, `educationLevelCode`, `categorySystem`, `categorySchool` vinculados al `AcademicPeriod` (histórico anual por período; el perfil actual no sobreescribe años escolares pasados)
- [x] **3A.3 — Endurecimiento de `excel-parser.util.ts` + tests unitarios:**
  - [x] Corregir `formatCedulaValue` y búsquedas por cédula (`ConstanciaService`, `ExcelUploadService`) para soportar prefijos **`V-` y `E-`** sin forzar `V` sobre `E-`, normalizando almacenamiento (`V-10744309` / formato canónico) y formateo con puntos solo en PDF
  - [x] Proteger `formatDateValue` ante `'00/00/0000'` devolviendo `null` en vez de `'0000-00-00'` (`Invalid Date`), y agregar helper `splitAvecFullName` usando `/\s{2,}/` para preservar apellidos compuestos (`DE`, `DEL`, `LA`)

#### Slice 3B (Completado): Diccionarios Editables AVEC (`AvecCatalog` CRUD)
- [x] **3B.1 — Entidad, Repositorio y Seed de `AvecCatalog`:**
  - [x] Crear entidad `avec_catalogs` (`id`, `catalogType`: `'CARGO' | 'NIVEL_EDUCATIVO' | 'TITULO'`, `code`, `staffTypeScope` nullable `'DOCENTE' | 'ADMINISTRATIVO' | 'OBRERO'`, `labelMale`, `labelFemale`, `isVerified`) con índice único `(catalogType, code, COALESCE(staffTypeScope, 'GLOBAL'))`
  - [x] Seed inicial con los 8 títulos (`LEM`, `LEI`, `PG`, `PGP`, `LND`, `TND`, `TSI`, `NG`), 8 niveles educativos (`EI`, `EDP`, `EIP`, `EMG`, `EMG1`, `EMG2`, `EMGT`, `TODAS`) y 13 cargos (`8` confirmados `isVerified: true` + `5` pendientes `isVerified: false`: `PSI`, `CDEM`, `CDE`, `CPD`, `CC`)
- [x] **3B.2 — Servicio y Controlador CRUD `/avec-catalogs` (Admin):**
  - [x] Endpoints `GET` (con filtros por `catalogType` / `isVerified`), `POST`, `PATCH /:id` (editar etiquetas M/F y marcar `isVerified = true`) y `DELETE /:id` bloqueado si el código está referenciado en asignaciones/snapshots activos; suite `.spec.ts` + `.http.spec.ts`

#### Slice 3C (Completado): Configuración Institucional en BD (`InstitutionSettings` CRUD)
- [x] **3C.1 — Entidad Singleton `InstitutionSettings` y Migración de `D-17`:**
  - [x] Centralizar en BD todo el membrete/pie editable del plantel (nombre legal, convenio MPPE–AVEC, código plantel `PD01022023`, código AVEC `230032`, RIF `J-09004532-5`, dirección, teléfonos, email, ciudad) + política `salarySourcePolicy` (`PLANTEL` | `SISTEMA`) + `foodBenefitDocente` / `foodBenefitAdministrativo` / `foodBenefitObrero`
  - [x] Vincular Firmante 1 (Directora) y Firmante 2 (Rector Administrativo / Padre) por relación directa `@ManyToOne` a `Employee` (`signer1EmployeeUserId`, `signer2EmployeeUserId` + `signer1Prefix` / `signer2Prefix`), evitando duplicar nombre/cédula/cargo y filtrando candidatos por políticas CASL (`GET /institution-settings/signer-candidates`)
- [x] **3C.2 — Endpoints `GET /institution-settings` y `PATCH /institution-settings` (Admin):**
  - [x] Seed inicial idempotente con los datos reales de 2023/2026 y reemplazo del fallback quemado en `ConstanciaService.resolveInstitutionalSignatories`

#### Slice 3D (Completado): Tablas de Nómina Mensual (`PayrollImport` & `PayrollSnapshot`) e Importador `.xls` Real
- [x] **3D.1 — Entidades y Repositorios de Nómina Mensual:**
  - [x] `PayrollImport`: metadatos de cada lote subido (`periodYear`, `periodMonth`, `academicPeriodId`, `staffType`, `filename`, `totalRowsProcessed`, `skippedVacancies`, `discrepancyWarningsCount`, `newCodesDetected`, `uploadedByUserId`, `createdAt`)
  - [x] `PayrollSnapshot` (separada de `Employee` y `EmployeePeriodAssignment`, vinculada a `employeeId`, `academicPeriodId`, `importId` con `UNIQUE(employeeId, periodYear, periodMonth, staffType)`): todas las columnas monetarias del Excel (`sueldoClasificacion`, `sueldoSistema`, `sueldoPlantel`, todas las primas incluso las en `0.00`, deducciones `SSO`/`RPE`/`FAOV` en Bs., totales bruto/neto, `hasSystemDiscrepancy`, `discrepancyDetails` JSONB, `cargoCodeAtPeriod`, `educationLevelAtPeriod`) protegidas estrictamente con **`{ select: false }` + `@ApiHideProperty()`**
- [x] **3D.2 — Servicio de Importación `.xls` Real (SheetJS directo, sin `.csv`):**
  - [x] Leer `.xls` directo en `ExcelUploadService` (evitando corrupción UTF-8/BOM del `.csv` manual), omitir y contar filas `VACANTE` / `V-0`, usar estrictamente `Fecha de ingreso al Plantel`
  - [x] **Resiliencia operativa:** no auto-desactivar usuarios ausentes del lote (evitar bajas falsas al subir una sola nómina); sobrescribir solo datos vigentes (`fullName`, `sexo`, `religion`, `academicTitleCode`, `postgraduateLevel`) y versionar asignación anual + snapshot mensual atómicamente en `dataSource.transaction`
  - [x] **Auto-descubrimiento + Discrepancias:** ante códigos desconocidos de `Cargo`/`Título`/`Nivel`, auto-crear fila en `avec_catalogs` con `isVerified: false` y devolver advertencias no bloqueantes junto al detalle de discrepancias `Plantel vs. SISTEMA`
  - [x] Deprecar datos/endpoints de prueba (`D-05` `seedActivities`, `D-18` mocks) y actualizar cobertura de tests unitarios + integración

#### Slice 3E (Completado): Alertas Administrativas (Campanita) y Limpieza de Prototipo
- [x] **3E.1 — Endpoint `GET /notifications/admin-alerts`:**
  - [x] Agregar conteo y lista accionable para administradores: códigos en `avec_catalogs` con `isVerified = false`, último lote `PayrollImport` con discrepancias `Plantel vs. SISTEMA` pendientes, y faltantes en `InstitutionSettings`

---

### Phase 4: Document Templates 1-to-1 & Payment Receipts

#### Slice 4A (Completado): Constancia de Trabajo 1-a-1 (`modelo de constancia de trabajo.pdf`)
- [x] **4A.1 — Membrete, Pie y Tipografía Exacta en `pdfmake`:**
  - [x] Integrar ambos logos oficiales (`LogoSantisimoSalvador` izquierda + logo `AVEC` derecha) y leer todos los datos del encabezado/pie desde `InstitutionSettings` en [header.section.ts](file:///c:/Users/Pob/Desktop/Pob/Unet/Informatica%208%20(8vo%20Semestre)/Servicio%20Comunitario/ServicioCominitario_Santisimo_Salvador/src/reports/sections/header.section.ts)
- [x] **4A.2 — Plantilla por `EmployeeType`, Desglose Salarial y Reglas de Bloqueo:**
  - [x] Implementar las 3 redacciones verificadas en el PDF: `DOCENTE` / `ADMINISTRATIVO` (*"en el cargo de [CARGO_SEGÚN_SEXO]"*) y `OBRERO` (*"como Personal Obrero"*), con negritas exactas en nombre, `N°` + C.I., fecha de ingreso al plantel, cargo y Beneficio de Alimentación
  - [x] Renderizar tabla tabular sin bordes (`Sueldo Base Mensual`, primas `> 0.00` omitiendo ceros y deducciones `SSO`/`RPE`/`FAOV`, `Total`, y `Beneficio de Alimentación`) con formato venezolano (`Bs. 1.000,00`) tomado del `PayrollSnapshot` correspondiente y `salarySourcePolicy`
  - [x] Bloquear emisión si `cargo.isVerified === false` o si faltan datos obligatorios en `InstitutionSettings`; congelar payload completo (montos, cargo, firmantes) en `DocumentVerification.metadata`, depurar campos mostrados en QR/verificación (etiqueta `Año Escolar`, omitir UUIDs internos como `academicPeriodId`) y mantener firmas paralelas + sello QR `SS-DOC:v1:...`
  - [x] Carnet Digital Permanente (`SS-EDID:v1:...`): persistir un único sello QR estable por empleado con solo identidad inmutable (`employeeId`, `userId`, `cedula`, `fullName`, fecha emisión) sin cifrar el cargo mutable ni rotar el IV en cada consulta, resolviendo cargo y estatus activo en vivo desde PostgreSQL al verificar (para poder imprimir/plastificar el carnet una sola vez mientras siga activo). **Recordatorio QA:** al modificar el formato del Carnet/ID, recordar al usuario probar la lectura QR desde el túnel de Cloudflare con la cámara real del teléfono.
- [x] **4A.3 — Pruebas Unitarias e Integración de Emisión y Verificación QR:**
  - [x] Verificar los 3 tipos (`OBRERO`, `DOCENTE`, `ADMINISTRATIVO`), etiquetas dinámicas de primas y validación QR con datos reales

#### Slice 4B: Recibos de Pago Mensuales (`DocumentType.RECIBO_PAGO`) (Post-Constancia)
- [x] **4B.1 — Reporte `pdfmake` de Recibo Mensual y Ajustes Post-Visita (13/12):**
  - [x] Reutilizar `PayrollSnapshot` (incluyendo ahora asignaciones + deducciones reales `SSO`, `RPE`, `FAOV` + neto a pagar) con sello QR criptográfico
  - [x] **Decisiones institucionales aplicadas:** fuente oficial fija a `SISTEMA` (eliminadas discrepancias y alertas `Plantel vs. SISTEMA`), solo `Horas Semanales` (omitida `Horas dedicación`), `CestaTicket` proporcional (`weeklyHours / 40`), diccionario oficial `.doc` (`24` cargos, `8` títulos, `8` niveles; pendientes de confirmar `CPD`, `CDE`, `EMGT`), carga `.xls` OLE2 + modo `contact_update` (correos/teléfonos por cédula) y QR de alta nitidez (`520px`)
- [ ] **4B.2 — Verificación Final Responsive Post-Phase 4:**
  - [ ] Revisión humana final multi-resolución (móvil/tablet/laptop/desktop) tras incorporar formularios, catálogos, nómina y vistas de Phase 3–4 para confirmar que no hay regresiones visuales

---

### Phase 5: Deployment (Beta, Feedback y Producción)

- [ ] Fix D-20: Create Dockerfile & production build validation
- [ ] Set up Vercel or Cloudflare Pages (frontend)
- [ ] Set up Render Web Service (backend) + **Neon (PostgreSQL)**
  - **DB decision (`Neon`)**: Selected over Render Free PostgreSQL (expires after free-tier trial) and Supabase Free (pauses after ~7 days of inactivity). Neon provides 500 MB persistent PostgreSQL at \$0 without international credit card requirements, scaling to zero when idle.
- [ ] Migrate from `synchronize: true` (`D-01` / `D-12`) to TypeORM migrations before production launch
- [ ] Configure environment variables, CORS, and strict production secret validation (`QR_SECRET_KEY`, `JWT_SECRET`, `TURNSTILE_SECRET_KEY`)
- [ ] Implement stateless cross-domain CSRF protection (`X-CSRF-Token` / proxy rewrite option)
- [ ] Despliegue Beta + recolección de feedback con la institución + ajustes finales y pase a producción definitivo
- [ ] Revisión post-Phase 5 de la entidad `Group` (fuera de uso desde Slice 3A): decidir su eliminación definitiva o eventual reactivación
- [ ] *(Opcionales post-Phase 5 si hay tiempo):* exportación masiva de constancias del mes en ZIP para administradores y envío de notificaciones/documentos por correo (SMTP / Gmail)

---

### Phase 6: Institutional Inventory Module (`Inventarios CSS 2026` — Asignado a Compañero)

#### Slice 6A: Catálogos y Modelo de Activos (`Inventarios`, `Cod Edificio y Piso`, `Cod Articulo`, `Cod Area`)
- [ ] Seed/CRUD catálogos para gramática `CSS-<Edificio>.<Piso>.<Articulo>.<Area>`: `Building` (`B`/`P`, 2), `Floor` (10 códigos), `AssetArticleType` (183 códigos), `AreaCode` (68 códigos)
- [ ] `InventoryAsset` entity: `code` (nullable/unique-where-present, dado que 63 filas reales carecen de código), `description`, `quantity` (`Unds.`, total actual 4,127), `brand`, `dimensionsCm`, normalized `status` (`ACTIVO` | `FUERA_DE_SERVICIO` | `PARCIAL`), `observations`, `lastUpdatedAt`
- [ ] `InventoryAudit` + `InventoryAuditItem` entities (`Planilla`): snapshot de conteo físico comparando `expectedUnits` vs `countedUnits`

#### Slice 6B: Parser Resiliente de Excel Sucio y Auditoría
- [ ] Soportar offset de encabezados (fila índice 4 en `Inventarios`, índice 3 en `Planilla`), forward-fill jerárquico de `Edificio`/`Piso`/`Área`, concatenación de filas sub-nota huérfanas (sin código/descripción/unidades) al ítem padre, fechas seriales Excel y advertencias no bloqueantes por códigos faltantes

#### Slice 6C: UI y Reportes de Inventario
- [ ] Vistas de inventario por edificio/piso/área, filtros por estatus (`Fuera de Servicio`), carga Excel y generación de `Planilla` de auditoría física en PDF/Excel

---

### Phase 7: Student Module (Tentativo / Futuro Lejano)

> **Nota de alcance:** Fase tentativa fuera del alcance prioritario actual (sujeta a viabilidad tras completar Phase 5 y Phase 6 de Inventario).

- [ ] Resolve all `pre-student-blocker` debt
- [ ] Design Student/Representative entities (y evaluar si `Group` se reactiva o se reemplaza aquí)
- [x] Create AcademicPeriod entity (Completed in Phase 2)
- [ ] Add student document types (`CONSTANCIA_ESTUDIO`, `NOTAS_CERTIFICADAS`, `SOLVENCIA_ADMINISTRATIVA`)
- [ ] Build student registration flow

---

## Unrelated Findings

> Log issues discovered during milestones that are out of scope.

| Date | Finding | Discovered In | Status |
|------|---------|---------------|--------|
| 2026-10-05 | Initial audit completed | overview.md | Logged |
| 2026-10-19 | In Edit Employee, missing backward navigation options/arrows | Edit Employee Flow | Logged |
| 2026-10-19 | Platform UI is currently adapted primarily for mobile only; desktop/tablet responsive layout needed | Global Frontend UI | Logged |
| 2026-10-19 | Study fallback employer defaults (D-17): determine whether signatories should be directory/high-member staff or team members, and configure via env vars | Document Generation | To Study |
| 2026-10-19 | Study constancia wording vs. DB schema: check whether employeeHours (Employee.hours_per_day) should say "horas diarias" or be calculated as "horas semanales" | Document Reports | To Study |
| 2026-10-28 | In `activity-service.service.spec.ts` line 80, `expect(service.log()).resolves.not.toThrow()` throws in Bun Test because `.resolves` unwraps `undefined` (should be `await expect(service.log()).resolves.toBeUndefined()`) | Test Suite (`activity-service.service.spec.ts`) | Logged |
| 2026-11-30 | Real institutional docs (`nomina-dd*`, `Inventarios*`, `.docx`) in `Servicio_Comunitario_Frontend/public/docs/` expose PII, salaries, and bank accounts in Vite `dist/docs/` on build; relocate out of `public/` | Real Docs Inspection | Open (Urgent) |
| 2026-11-30 | `formatCedulaValue` (`src/empleados/utils/excel-parser.util.ts`) & `ExcelUploadService` force prefix `V` when absent, corrupting `E-` cédulas (e.g. `E-81.911.476` in real constancia) | Payroll Template & Parser Audit | Logged |
| 2026-11-30 | `formatDateValue('00/00/0000')` emits `'0000-00-00'` (`Invalid Date`), causing `ExcelUploadService` to silently default `start_date` to today | Real XLS Payroll Audit | Logged |

---

## Ideas & Future

- Template engine for documents (JSON-driven layouts)
- Worker threads for Excel parsing
- Streaming XLSX import for large files
- Employee career history table
- Monthly activities breakdown table in constancia report (Protected in `src/reports/constanciaMensual.report.ts` via `AI_PRESERVE_FEATURE` until historical activity recording is fully standardized)
- Academic period management (Advanced to Phase 2)
- Payroll receipts module (Periodic monthly issuance)
- Dashboard & Employee Subtypes (Pre-deploy / Phase 2–3):
  - Distinguish institutional employee subtypes (`docente`, `administrativo`, `obrero`) in DB/schemas/templates since payment/document templates and dashboard cards differ by role.
  - Make `/dashboard` the primary authenticated home view (replacing `/` landing redirect where appropriate) displaying tailored summaries: active academic-period position/sections/schedule for regular employees and institutional KPIs/quick actions for admins.
- Optional DB-level snapshot integrity hash (embedding `sha256(metadata)` in QR token to detect unauthorized direct SQL modifications in DB)
- Security Hardening:
  - Implemented: IDOR self-or-admin checks on `empleados` routes, Admin auth on `basic-reports`, `helmet()` HTTP security headers, `NODE_ENV !== 'production'` gate on Swagger `/docs`, `trust proxy` in production, `tokenVersion` on `User` for zero-extra-query JWT revocation (password change + logout), global per-user `UserThrottlerGuard`, and role-aware `RolePdfThrottleGuard` (30/min admin, 10/min employee) on PDF generation.
  - Remaining for deployment: CSRF mitigation (`vercel.json` `/api` rewrite or shared root domain with `sameSite: 'lax'`) and strict production secret validation (`QR_SECRET_KEY`, `JWT_SECRET`, `TURNSTILE_SECRET_KEY`).
