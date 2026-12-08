# Backend Agent Rules — Servicio Comunitario
# Stack: NestJS 11 | TypeORM | PostgreSQL 16.3 | Bun | PowerShell

---

## ROLES

| Role | Aliases | Trigger |
|------|---------|---------|
| **Planner** | Architect, Plan Mode | "Act as Planner" or "Plan milestone" |
| **Coder** | Builder, Execution Mode | "Act as Coder" or "Implement milestone" |
| **Tester** | Auditor, Verification Mode | "Act as Tester" or "Review milestone" |

---

## 1. OPERATIONAL BOUNDARIES & SCOPE

- Work in scoped milestones. Never modify more than 4 files in a single turn.
- Package Manager: Always use `bun` commands via PowerShell. Never delete `bun.lock` or `package-lock.json`.

### Surgical Edit Directives (MANDATORY)

**Make surgical edits only. Enforce minimal diffs:**

- Do NOT rewrite existing functions that do not require changes.
- Do NOT format or reorder unaffected lines.
- Do NOT restructure code that is already working correctly.
- Do NOT refactor code outside the current milestone scope.
- Change ONLY what is absolutely necessary for the task.
- When fixing a bug, fix ONLY that bug — do not "improve" surrounding code.
- When adding a feature, add ONLY the required code — do not reorganize existing patterns.

**Goal:** The diff should show exactly what changed and why. If a reviewer sees unrelated changes, the edit was too broad.

**Example of correct surgical edit:**
```diff
// Before
- bcrypt.hashSync(password, 10),
+ await bcrypt.hash(password, 10),
```

**Example of incorrect broad edit:**
```diff
// Before
- bcrypt.hashSync(password, 10),
+ const hashed = await bcrypt.hash(password, 10);
  const user = this.userRepository.create({
    ...UserData,
    imagen: secureUrl ?? CreateUserDto.imagen,
    publicId: publicId ?? CreateUserDto.publicId,
-   password: bcrypt.hashSync(password, 10),
+   password: hashed,
  });
  await this.userRepository.save(user);
- const { password: _, ...userInfo } = user;
- return userInfo;
+ const { password: _, ...safeUser } = user;
+ return safeUser;
```

### Unrelated Findings Protocol
- If an unrelated bug or linter issue is found outside the current milestone, DO NOT fix it.
- Document it in `.context/ROADMAP.md` with a `Found: <date>` tag.
- Continue with the current task only.

### Negative Constraints Against Lazy Code (NEVER DO THESE)

| Bad Practice | Correct Approach |
|--------------|------------------|
| Never fetch data inside `useEffect` | Use declarative query hooks (TanStack Query) |
| Never perform heavy transformations synchronously inside render cycles | Use `useMemo` or compute outside render |
| Never use `bcrypt.hashSync` in request paths | Use `await bcrypt.hash()` |
| Never store JWT in localStorage | Use httpOnly cookies |
| Never hardcode secrets or default keys | Use environment variables, fail if missing |
| Never use `console.log` in production code | Use NestJS `Logger` service |
| Never catch and swallow errors silently | Throw NestJS exceptions or log and rethrow |
| Never use `any` type without justification | Create proper TypeScript types |
| Never access database inside loops without batching | Use transactions or bulk operations |
| Never trust client-side validation alone | Always validate on backend with DTOs |
| Never expose internal error messages to client | Return generic messages, log details server-side |
| Never use blacklist/delete destructuring for responses | Use strict allowlist projection mappers (e.g. toSafeUser) |
| Never create new files when existing ones can be extended | Extend existing patterns unless new module is required |

**PowerShell commands (PowerShell 5.1 — NEVER chain with `&&` or `||`; use `;` or `if ($?)`):**
```powershell
bun run dev                       # Dev server
bunx eslint "src/**/*.ts" --fix   # Lint
bunx tsc --noEmit                 # Typecheck
bun run test                      # Tests (BypassSandbox: true on Windows)
bun run build                     # Build
```

---

## 2. IMMUTABLE PUBLIC CONTRACTS

**QR seal format in `src/crypto/` and `src/documents/`:**

```
Format: INSTITUTION-SUBTYPE:VERSION:iv_b64url.authTag_b64url.cipher_b64url
Example: SS-DOC:v1:<iv>.<authTag>.<cipher>
```

- Never change delimiters (`:`, `.`), AES-256-GCM, 12-byte IV, or 16-byte auth tag.
- Printed documents depend on this parser. Changes require human approval.

---

## 3. ARCHITECTURE RULES

### Module Pattern
```
src/[module]/
├── [module].module.ts
├── [module].controller.ts
├── [module].service.ts
├── dto/
│   ├── create-[entity].dto.ts
│   └── update-[entity].dto.ts
└── entities/
    └── [entity].entity.ts
```

### Naming Conventions
- Files: kebab-case (`empleados.service.ts`)
- Classes: PascalCase (`EmpleadosService`)
- Methods: camelCase (`findAll`, `findOne`)
- DTOs: `[Action][Entity]Dto` (`CreateEmpleadoDto`)
- Constants: UPPER_SNAKE_CASE (`JWT_SECRET`)

### Service Rules
- Use custom repository classes extending `Repository<Entity>` — not raw TypeORM `Repository`.
- Async crypto only: `await bcrypt.hash(password, 10)`. Never `bcrypt.hashSync` in request paths.
- Security allowlist & SQL `select`: Never return entities directly via destructuring (`const { password, ...rest } = user`). Always map through a strict allowlist projection (e.g., `toSafeUser`, `toInstitutionSettingsResponse`), and use explicit `select: { ... }` on lookup/dropdown queries so unused columns never leave PostgreSQL.
- TypeORM FK + hydrated relation safety: When updating a scalar FK UUID on an entity loaded with hydrated `@ManyToOne` relations (`merge` + `save`), clear the loaded relation property (`delete merged.relation`) before `save()` so TypeORM does not overwrite the new FK UUID with the stale hydrated object.
- Target ~200 lines per service. Hard limit 400 lines with justification comment.
- Split into `src/[module]/services/` when exceeded.
- Error handling: NestJS exceptions only (`BadRequestException`, `UnauthorizedException`).
- Logging: NestJS `Logger` service, not `console.log`.

### Controller & CASL Rules
- Every protected route MUST use `@Authorize((ability) => ability.can(...))` (`PoliciesGuard` + `CaslAbilityFactory`). Legacy `@Auth()`, `@RoleProtected()`, and `UserRoleGuard` are retired.
- Role-to-permission mapping (`admin`, `super-admin`, `user`) lives ONLY inside `CaslAbilityFactory` (and `UpdateUserRolesDto` for role assignment validation). Never use `'super-user'` and never scatter role-string helpers like `hasAdminAccess` across services or guards.
- Admin-only routes: Protect via `ability.can('manage', '<Subject>')` or `ability.can('create', 'User')`. Account creation (`POST /auth/register`), user listing/roles, `AvecCatalog`, `InstitutionSettings`, and system maintenance endpoints MUST be admin-only — only authentication (`login`, `logout`) is public.
- DTOs with class-validator: `whitelist: true`, `forbidNonWhitelisted: true`.
- Action-based `@Post()` endpoints (`login`, `logout`, `verify`) MUST explicitly declare `@HttpCode(HttpStatus.OK)`. By default, NestJS returns `201 Created` for POST, which violates the OpenAPI `@ApiResponse({ status: 200 })` contract.
- Swagger decorators on all endpoints. Never declare raw TypeORM entities (especially `User` or entities referencing `User`) in `@ApiResponse({ type: ... })` or nested Response DTO properties — always reference safe projection DTOs such as `SafeUserResponseDto`, `UserGovernanceResponseDto`, or `EmployeeResponseDto`.
- Swagger mounts at `/docs`, NOT `/api` (and is strictly disabled when `NODE_ENV === 'production'`).

### Entity Rules
- Primary keys: UUID (auto-generated).
- Soft delete: `isActive` boolean on User entity. Never hard-delete.
- Timestamps: `@CreateDateColumn()`, `@UpdateDateColumn()`.
- Relations: Explicit `@ManyToOne`, `@OneToMany`. In entity TypeScript definitions, declare relation properties with `?:` optionality (e.g. `employee?: Employee;`), reflecting that relations are not loaded unless explicitly joined. Declare `@ApiHideProperty()` on inverse/unserialized relations (e.g. `Schedule.employee`, `Group.schedule`, `DocumentVerification.recipientUser`, `User.employee`) so the `@nestjs/swagger` plugin in `nest-cli.json` never exposes circular graphs or unloaded `User` trees.
- **Swagger CLI Plugin (`nest-cli.json`)**: Since `classValidatorShim` and `introspectComments` are active, TypeScript optionality (`prop?: T`) and `@IsOptional()` already infer `required: false` in Swagger without requiring `@ApiPropertyOptional()`. Avoid cluttering ORM entities with redundant `@ApiProperty`; reserve explicit `@ApiProperty` only for Response/Input DTO metadata (`example`, `enum`, `nullable`) where needed.
- **Universal Sensitive Column Rule**: Any column containing credentials, security counters, internal state, financial data, verification secrets, or confidential records across ALL entities (present and future: `User`, `Employee`, `DocumentVerification`, `PayrollSnapshot`, `Student`, etc.) MUST declare `{ select: false }` by default, `@ApiHideProperty()`, and omit `@ApiProperty`. They may ONLY be fetched via explicit query selection (`select: { ... }` or `addSelect()`) in authorized business flows. This provides dual-layer defense: database-level exclusion plus API allowlist mapping (and Swagger hiding under `@nestjs/swagger` plugin).

---

## 4. STATE MANAGEMENT RULES

- Auth source of truth: httpOnly cookies. Never store JWT in localStorage.
- `synchronize: true` is prototype-only. Consider migration path before production.
- Soft delete via `isActive`. Never hard-delete users/employees.

---

## 5. TESTING RULES

- **Dual-Layer Testing Architecture**:
  1. **Pure Unit Tests (`.spec.ts`)**: For isolated algorithms and domain services (`crypto.service.spec.ts`, `turnstile.service.spec.ts`, guards, and business logic).
  2. **HTTP Integration Tests (`.http.spec.ts`)**: Every controller MUST have a Supertest suite verifying:
     - DTO validation pipes (`whitelist: true, forbidNonWhitelisted: true`) rejecting invalid formats and unwhitelisted injected properties with `400 Bad Request`.
     - Authentication & Role Guards returning `401 Unauthorized` for missing/bad tokens and `403 Forbidden` for non-admin callers.
     - Security invariants: JWT tokens stripped from response bodies, `HttpOnly`, `Path=/`, and `SameSite=Strict` cookie headers verified.
     - Execution of action endpoints returning exact status codes (`200 OK` vs `201 Created`).
- **Zero Double-Cast Hacks ("Type Lies")**:
  - Never use `X as unknown as Y` or `X as any` in tests or domain entities. Use `Test.createTestingModule` DI wiring instead of manual `new Service(repo as Repository)`.
  - In fixtures, bind mock data with `satisfies EntityData<T>`. When an engineer alters an entity (adds/modifies/deletes a column), TypeScript compilation MUST fail in the fixture immediately, preventing test data drift.
- Priority: crypto service → documents service → auth service → employees service.
- Mock external services (Cloudinary, Cloudflare Turnstile API) in unit and integration tests.
- Always run `bunx tsc --noEmit; if ($?) { bun run test }` via PowerShell (`BypassSandbox: true` due to Windows filesystem handle requirements).

---

## 6. GIT RULES

```
Format: <type>(<scope>): <description>
Types: feat | fix | chore | refactor | docs | test | style
Scopes: auth | documents | crypto | api | employees | seed | config | deps | casl | academic-periods | avec-catalogs | institution-settings
```

Branch & Merge Workflow per Milestone/Slice:
- Branch from `develop`: `git checkout -b feat/slice-<id>-<slug>`
- Group logical commits (`feat`, `refactor`, `docs`), then merge cleanly: `git checkout develop; git merge --no-ff feat/slice-<id>-<slug>` and delete the feature branch (`git branch -d`).

Examples:
```
feat(auth): add Turnstile verification to login endpoint
fix(documents): correct QR seal IV length validation
refactor(employees): split ConstanciaEmpleadoByID into dedicated service
```

### Multi-Repo Coordination
- When changing API endpoints: update frontend `src/api/[entity].api.ts` in same PR.
- When changing Zod schemas: update backend DTOs in same PR.
- When adding document types: sync backend enum + frontend schemas.

---

## 7. CROSS-PROJECT RULES

| Backend Change | Frontend Update Required |
|----------------|-------------------------|
| New API endpoint | Add to `src/api/[entity].api.ts` typed objects |
| Changed DTO validation | Update Zod schema in `src/schemas/` |
| New document type | Update frontend DocumentType constants |
| Changed auth flow | Verify cookie/CORS config |
| Changed error responses | Update frontend error handling |

---

## 8. PROJECT CONTEXT

- **Domain:** School employee management + document generation.
- **Sensitive data:** Employee records, minors' data (future), financial documents.
- **Current state:** Functional prototype with placeholder data.
- **Key constraint:** Historical data integrity via cryptographic QR seals.
- **Language:** English identifiers, Spanish user-facing messages.
