# HANDOFF — Backend (`ServicioCominitario_Santisimo_Salvador`)

> **Uso en nueva conversación:** Referencia directamente este archivo (`.context/HANDOFF.md`) junto con `AGENTS.md`, `.context/ROADMAP.md` y `.context/Plan_de_Fases_y_Slices.md`.

---

## 1. Propósito, Repositorios Separados y Estructura Actual

- **Institución:** U.E. Colegio Santísimo Salvador (Convenio MPPE – AVEC, San Cristóbal, Táchira, Venezuela).
- **Objetivo del sistema:** Gestionar expedientes del personal (**Docente**, **Administrativo**, **Obrero**), importar nóminas mensuales oficiales `.xls` (SISTAVEC / AVEC), y emitir **Constancias de Trabajo**, **Recibos de Pago** y **Carnets Digitales** verificables mediante sellos criptográficos QR (`AES-256-GCM`).
- **Arquitectura de 2 repositorios independientes (carpetas hermanas bajo `Servicio Comunitario/`):**
  - **Backend (este repo):** `ServicioCominitario_Santisimo_Salvador/` (NestJS 11, TypeORM, PostgreSQL 16.3, Bun, PowerShell 5.1, `pdfmake`).
  - **Frontend (repo hermano):** `../Servicio_Comunitario_Frontend/` (React 19, Vite 8, TanStack Router/Query, Zustand, Zod, Tailwind v4, Shadcn/Base-UI).
  - Ambos repositorios tienen su propio `.git`, `AGENTS.md` y carpeta `.context/`, y se coordinan siempre al cambiar endpoints/DTOs/schemas.
- **Rama activa:** `develop` (todos los slices hasta **3C** están completados, probados y mergeados; `AGENTS.md` recién actualizado con `/learn`).
- **Documentos clave en `.context/` y `docs/`:**
  - `.context/Plan_de_Fases_y_Slices.md` (referencia rápida de objetivos por Slice, sincronizado en ambos repos).
  - `.context/ROADMAP.md`, `.context/ARCHITECTURE.md`, `.context/DECISIONS.md`, `.context/SPEC-document-generation.md`, `.context/SPEC-employee-management.md`, `.context/TEST_SUITE_INVENTORY.md`.
  - `../Servicio_Comunitario_Frontend/docs/Ayuda Excel Santisimo.md` (análisis técnico exacto de columnas `.xls`, trampas de deducciones `SSO`/`RPE`/`FAOV`, vacantes `V-0`, fechas y discrepancias `Plantel vs. SISTEMA`).
  - `../Servicio_Comunitario_Frontend/docs/modelo de constancia de trabajo.pdf` (plantilla real 1-a-1 de Obrero, Docente y Administrativo).
  - `../Servicio_Comunitario_Frontend/docs/nomina-dd-centro-2026-11-23.xls` (archivo real de nómina docente/directivo).

### Estructura Actual de Carpetas (`ServicioCominitario_Santisimo_Salvador/`)
```text
ServicioCominitario_Santisimo_Salvador/
├── .context/                   # ROADMAP, Plan_de_Fases_y_Slices, HANDOFF, ARCHITECTURE, DECISIONS, SPECs
├── test/
│   ├── fixtures/               # Factories y datos canónicos tipados para tests
│   ├── app.e2e-spec.ts
│   └── jest-e2e.json
├── src/
│   ├── academic-periods/       # CRUD períodos escolares + activación atómica
│   ├── assets/                 # Logos oficiales e imágenes usadas por pdfmake
│   ├── auth/                   # JWT httpOnly cookies, tokenVersion, Turnstile, ValidRoles
│   ├── avec-catalogs/          # CRUD diccionarios AVEC (CARGO, NIVEL_EDUCATIVO, TITULO) + isVerified
│   ├── casl/                   # CaslAbilityFactory + PoliciesGuard + @Authorize (única fuente de permisos)
│   ├── cloudinary/             # Almacenamiento de fotos de perfil
│   ├── common/                 # Middlewares y guards transversales (UserThrottlerGuard / RolePdfThrottleGuard)
│   ├── crypto/                 # Cifrado AES-256-GCM y QR seals (SS-DOC:v1 / SS-EDID:v1)
│   ├── documents/              # Registro histórico y verificación criptográfica DocumentVerification
│   ├── empleados/              # Empleados, EmployeePeriodAssignment, ConstanciaService, ExcelUploadService, ActivityService
│   ├── helpers/                # Utilidades de formato de fecha y texto para PDFs
│   ├── institution-settings/   # Singleton editable (membrete, códigos, cestaticket, firmantes FK + CASL)
│   ├── interfaces/             # Tipos compartidos (pdfmake, error.response)
│   ├── printer/                # Servicio wrapper de pdfmake
│   ├── reports/                # Plantillas pdfmake (employementLetterByID, header.section)
│   └── seed/                   # Seeders idempotentes por orden relacional + script standalone
├── AGENTS.md
└── package.json
```

### Arquitectura Backend Actual (`src/`)
- `auth/`: JWT en cookies `httpOnly`, `tokenVersion` para revocación, Turnstile anti-bot, `ValidRoles` (`admin`, `super-admin`, `user`).
- `casl/`: **`CaslAbilityFactory`** — fuente única de verdad de permisos RBAC + ABAC (`packRules` enviado en login/me/self-update). `@Authorize(...)` + `PoliciesGuard` en todos los controladores (`@Auth`, `@RoleProtected` y `UserRoleGuard` fueron eliminados).
- `empleados/`: `Employee` + `EmployeePeriodAssignment` (histórico anual por período escolar), `ConstanciaService` (ya resuelve firmantes/nombre institucional desde `InstitutionSettingsService`), `ExcelUploadService`, `ActivityService`. `Schedule` y `Group` retirados de flujos activos.
- `academic-periods/`: CRUD de períodos escolares (`AcademicPeriod`) y activación atómica.
- `avec-catalogs/`: Diccionarios editables (`CARGO`, `NIVEL_EDUCATIVO`, `TITULO`) con inflexión M/F y bandera `isVerified` (29 filas seedeadas, 5 cargos pendientes de verificación).
- `institution-settings/`: Singleton (`PRIMARY`) editable con membrete oficial, códigos (`PD01022023`, `230032`, `J-09004532-5`), `salarySourcePolicy` (`PLANTEL` | `SISTEMA`), Cestaticket por `EmployeeType`, y firmantes 1 y 2 vinculados por relación `@ManyToOne` a `Employee` (+ `signer1Prefix`/`signer2Prefix`), con `GET /institution-settings/signer-candidates` filtrado por CASL y `select` SQL mínimo.
- `crypto/` & `documents/`: Sello inmutable `SS-DOC:v1:...` / `SS-EDID:v1:...` (AES-256-GCM, 12B IV, 16B tag) y `DocumentVerification`.
- `seed/`: Seeder idempotente (`bun run seed` en terminal o `GET /api/seed` en dev) en orden relacional.

---

## 2. Estado de Fases y Slices (Plan Maestro)

| Slice / Fase | Estado | Qué cumple / Objetivo |
|---|---|---|
| **Slice 3.0** (CASL Puro) | Completado | Permisos backend-driven (`CaslAbilityFactory` + `packRules`); eliminados `UserRoleGuard`, `@Auth`, `hasAdminAccess` y rol `'super-user'` (renombrado a `'super-admin'`). Diseño futuro Phase 7 documentado en `ROADMAP.md` (`user` base + `employee` + `student`/`representative`). |
| **Slice 3A** (Limpieza + BD Real) | Completado | Retiro de `Schedule`/`Group` de flujos activos; columnas reales en `User`/`Employee`/`EmployeePeriodAssignment`; `normalizeCedulaCanonical` (`V-`/`E-`), `parseDateValueOrNull`, `splitAvecFullName`. |
| **Slice 3B** (`AvecCatalog` CRUD) | Completado | Diccionarios `avec_catalogs` editables M/F y verificables (`isVerified`) + API admin `/avec-catalogs`. |
| **Slice 3C** (`InstitutionSettings`) | Completado | Configuración institucional singleton + firmantes vinculados por FK `@ManyToOne` a `Employee` (sin duplicar nombre/C.I./cargo) + `ConstanciaService` integrado. |
| **Slice 3D** (Nómina `.xls` Real) | **SIGUIENTE** | Entidades `PayrollImport` + `PayrollSnapshot` (columnas monetarias con `{ select: false }` + `@ApiHideProperty()`), lector `.xls` directo con SheetJS (vacantes `V-0`, `Fecha de ingreso al Plantel`, auto-descubrimiento en `avec_catalogs`, discrepancias `Plantel vs. SISTEMA`, sin auto-desactivar ausentes) y retiro de `seedActivities` (`D-05`). |
| **Slice 3E** (Alertas Admin) | Pendiente | `GET /notifications/admin-alerts` (códigos `isVerified=false`, discrepancias de nómina, faltantes en `InstitutionSettings`). |
| **Slice 4A** (Constancia 1-a-1 & Carnet) | Pendiente | Doble logo (Santísimo + AVEC), `header.section.ts` desde `InstitutionSettings`, 3 redacciones (`DOCENTE`/`ADMINISTRATIVO`/`OBRERO`), desglose tabular de `PayrollSnapshot`, bloqueo si `isVerified === false`, Carnet permanente `SS-EDID`. |
| **Slice 4B** (Recibos de Pago) | Pendiente | `DocumentType.RECIBO_PAGO` en `pdfmake` reutilizando `PayrollSnapshot` (asignaciones + deducciones `SSO`/`RPE`/`FAOV` + neto). |
| **Phase 5** (Deployment) | Pendiente | `Dockerfile`, migraciones TypeORM (retirar `synchronize: true`), Render + **Neon** + Vercel/Cloudflare Pages, validación estricta de secretos, CSRF cross-domain y decisión sobre tabla `Group`. |
| **Phase 6** (Inventarios CSS 2026) | Pendiente (Compañero) | Catálogos (`Building`, `Floor`, `AssetArticleType`, `AreaCode`) y parser `Inventarios CSS 2026 (Excel) (1).xlsx`. |

---

## 3. Reglas Operativas Críticas (`AGENTS.md`)

- **Máximo 4 archivos modificados por turno**, diffs quirúrgicos, cero `as any` / `as unknown as`.
- **PowerShell 5.1:** Nunca usar `&&` ni `||`; usar `;` o `if ($?)`.
- **Verificación (`BypassSandbox: true`):** `bunx tsc --noEmit; if ($?) { bun run test }` (último resultado verificado: **38/38 suites, 262/262 tests**).
- **TypeORM:** Repositorios custom, `select` SQL explícito en lookups, `{ select: false }` + `@ApiHideProperty()` en columnas financieras/sensibles (`PayrollSnapshot`), y `delete merged.relation` antes de `save()` al cambiar FKs hidratadas.
- **Git:** Rama `feat/slice-3d-payroll-xls` desde `develop` -> commits lógicos -> `git merge --no-ff` en `develop`.

---

## 4. Primeros Pasos Recomendados para Slice 3D

1. Leer `../Servicio_Comunitario_Frontend/docs/Ayuda Excel Santisimo.md` (secciones 2.3 y 3) y `.context/ROADMAP.md` (sección `Slice 3D`).
2. Confirmar si ya se cuenta con `.xls` de **Administrativo** / **Obrero** o diseñar `PayrollImport` + `PayrollSnapshot` preparados para los 3 `EmployeeType`.
3. Verificar con SheetJS (`xlsx`) directamente contra `nomina-dd-centro-2026-11-23.xls` el parseo de cabeceras y fechas BIFF8.
