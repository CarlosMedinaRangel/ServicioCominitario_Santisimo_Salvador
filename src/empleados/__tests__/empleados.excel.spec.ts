import { Readable } from 'stream';
import { DataSource, Repository } from 'typeorm';
import * as XLSX from 'xlsx';
import { ExcelUploadService } from '../services/excel-upload.service';
import { Employee } from '../entities/employee.entity';
import { User } from '../../auth/entities/auth.entity';
import { createMockUser, MockType } from '../../../test/fixtures/user.fixture';
import { createMockEmployee } from '../../../test/fixtures/employee.fixture';
import { createEmpleadosServiceTestModule } from '../../../test/fixtures/empleados-service.factory';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed_test_password'),
}));

function createExcelFileBuffer(rows: unknown[][]): Express.Multer.File {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  return {
    buffer,
    fieldname: 'file',
    originalname: 'empleados_test.xlsx',
    encoding: '7bit',
    mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    size: buffer.length,
    destination: '',
    filename: 'empleados_test.xlsx',
    path: '',
    stream: Readable.from(buffer),
  };
}

describe('EmpleadosService - Excel Bulk Upload (uploadFile)', () => {
  let service: ExcelUploadService;
  let mockEmployeeRepo: MockType<Repository<Employee>>;
  let mockUserRepo: MockType<Repository<User>>;
  let mockDataSource: MockType<DataSource>;
  let mockAssignmentSave: jest.Mock;

  const mapping = {
    cedula: 0,
    fullName: 1,
    email: 2,
    position: 3,
    start_date: 4,
    hours_per_day: 5,
  };

  beforeEach(async () => {
    mockEmployeeRepo = {
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      create: jest.fn((dto) => createMockEmployee(dto)),
      save: jest.fn((entity) => Promise.resolve(createMockEmployee(entity))),
    };

    mockUserRepo = {
      findOneBy: jest.fn(),
      create: jest.fn((dto) => createMockUser(dto)),
      save: jest.fn((entity) => Promise.resolve(createMockUser(entity))),
    };

    const module = await createEmpleadosServiceTestModule({
      employeeRepo: mockEmployeeRepo,
      userRepo: mockUserRepo,
    });
    service = module.excelUploadService;
    mockDataSource = module.mocks.dataSource;
    mockAssignmentSave = module.mocks.assignmentRepo.save as jest.Mock;
  });

  it('should record an error if a row has neither email nor cedula', async () => {
    const file = createExcelFileBuffer([
      ['Cédula', 'Nombre Completo', 'Email', 'Cargo', 'Fecha Ingreso', 'Horas'],
      ['', 'Juan Sin Identificacion', '', 'Docente', '2023-01-15', 8],
    ]);

    const result = await service.uploadFile(file, mapping);

    expect(result.success).toBe(false);
    expect(result.created).toBe(0);
    expect(result.updated).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toEqual({
      row: 2,
      field: 'email/cedula',
      message: 'Email o cédula es requerido',
    });
    expect(mockDataSource.transaction).toHaveBeenCalled();
  });

  it('should create new user and new employee when neither exists in database', async () => {
    (mockUserRepo.findOneBy as jest.Mock).mockResolvedValue(null);
    (mockEmployeeRepo.findOneBy as jest.Mock).mockResolvedValue(null);

    const file = createExcelFileBuffer([
      ['Cédula', 'Nombre Completo', 'Email', 'Cargo', 'Fecha Ingreso', 'Horas'],
      ['V-20111222', 'Elena Rostova', 'elena@santisimo.edu', 'Coordinadora', '2022-09-01', 8],
    ]);

    const result = await service.uploadFile(file, mapping);

    expect(result.success).toBe(true);
    expect(result.created).toBe(1);
    expect(result.updated).toBe(0);
    expect(result.errors).toHaveLength(0);
    expect(mockDataSource.transaction).toHaveBeenCalled();

    expect(mockUserRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'elena@santisimo.edu',
        fullName: 'Elena Rostova',
        password: 'hashed_test_password',
      }),
    );
    expect(mockUserRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        cedula: 'V-20111222',
      }),
    );
    expect(mockEmployeeRepo.create).toHaveBeenCalled();
    expect(mockEmployeeRepo.save).toHaveBeenCalled();
  });

  it('should update existing user and employee when already present', async () => {
    const existingUser = createMockUser({
      id: 'existing-user-uuid',
      cedula: 'V-15000000',
      fullName: 'Antiguo Nombre',
      email: 'antiguo@santisimo.edu',
    });
    const existingEmployee = createMockEmployee({
      userId: existingUser.id,
      position: 'Docente Auxiliar',
    });

    (mockUserRepo.findOneBy as jest.Mock).mockResolvedValue(existingUser);
    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(existingEmployee);

    const file = createExcelFileBuffer([
      ['Cédula', 'Nombre Completo', 'Email', 'Cargo', 'Fecha Ingreso', 'Horas'],
      ['15.000.000', 'Nuevo Nombre Actualizado', 'antiguo@santisimo.edu', 'Profesor Titular', '2020-01-01', 6],
    ]);

    const result = await service.uploadFile(file, mapping);

    expect(result.success).toBe(true);
    expect(result.created).toBe(0);
    expect(result.updated).toBe(1);
    expect(result.errors).toHaveLength(0);
    expect(mockDataSource.transaction).toHaveBeenCalled();

    expect(mockUserRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Nuevo Nombre Actualizado',
        cedula: 'V15000000',
      }),
    );
    expect(mockAssignmentSave).toHaveBeenCalledWith(
      expect.objectContaining({
        position: 'Profesor Titular',
        hours_per_day: 6,
      }),
    );
  });

  it('should catch database errors during row processing and log them to error accumulator without halting next rows', async () => {
    (mockUserRepo.findOneBy as jest.Mock).mockRejectedValueOnce(new Error('DB Connection Timeout'));

    const file = createExcelFileBuffer([
      ['Cédula', 'Nombre Completo', 'Email', 'Cargo', 'Fecha Ingreso', 'Horas'],
      ['V-99999999', 'Fallo Fila', 'fallo@santisimo.edu', 'Obrero', '2021-01-01', 8],
    ]);

    const result = await service.uploadFile(file, mapping);

    expect(result.success).toBe(false);
    expect(result.created).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(2);
    expect(result.errors[0].message).toContain('DB Connection Timeout');
    expect(mockDataSource.transaction).toHaveBeenCalled();
  });

  it('should atomically roll back entire batch when one row fails in a multi-row upload', async () => {
    // Fila 1 es válida, Fila 2 falla por cédula/email faltante
    (mockUserRepo.findOneBy as jest.Mock).mockResolvedValue(null);
    (mockEmployeeRepo.findOneBy as jest.Mock).mockResolvedValue(null);

    const file = createExcelFileBuffer([
      ['Cédula', 'Nombre Completo', 'Email', 'Cargo', 'Fecha Ingreso', 'Horas'],
      ['V-11111111', 'Empleado Uno Valido', 'uno@santisimo.edu', 'Docente', '2023-01-15', 8],
      ['', 'Empleado Dos Invalido', '', 'Docente', '2023-01-15', 8],
    ]);

    const result = await service.uploadFile(file, mapping);

    // Debido a la transacción atómica, ningún registro debe quedar guardado (created = 0, updated = 0)
    expect(result.success).toBe(false);
    expect(result.created).toBe(0);
    expect(result.updated).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(3);
    expect(result.errors[0].field).toBe('email/cedula');
    expect(mockDataSource.transaction).toHaveBeenCalled();
  });

  describe('contact_update mode (Correos y Teléfonos del Personal)', () => {
    it('should split multiple phone numbers cleanly and match EXTRANJERO (E-) cedulas via Nac Titular', async () => {
      const userV = createMockUser({
        id: 'u-v-1',
        cedula: 'V-15293959',
        email: '15293959-santisimoemail@gmail.com',
        roles: ['user'],
      });
      const userE = createMockUser({
        id: 'u-e-1',
        cedula: 'E-81911476',
        email: '81911476-santisimoemail@gmail.com',
        roles: ['user'],
      });

      (mockUserRepo.findOneBy as jest.Mock).mockImplementation(
        async (where: { cedula?: string; email?: string }) => {
          if (where.cedula === 'V-15293959') return userV;
          if (where.cedula === 'E-81911476') return userE;
          return null;
        },
      );

      const file = createExcelFileBuffer([
        ['Nac Titular', 'Cédula Títular (*)', 'CORREO', 'NUMERO TELEFONO '],
        ['VENEZOLANO', 15293959, 'docente1@gmail.com ', '0416-7609045 / 0416-5763614'],
        ['EXTRANJERO', 81911476, 'extranjero@gmail.com', '0414- 1773498'],
        ['VENEZOLANO', 99999999, 'noexiste@gmail.com', '0424-7533677  0276-3431934'],
      ]);

      const result = await service.uploadFile(
        file,
        { cedula: 1, email: 2, telefono: 3 },
        undefined,
        { uploadMode: 'contact_update' },
      );

      expect(result.success).toBe(true);
      expect(result.created).toBe(1);
      expect(result.updated).toBe(2);
      expect(result.skippedVacancies).toBe(0);
      expect(result.errors).toHaveLength(0);
      expect(mockUserRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'u-v-1',
          email: 'docente1@gmail.com',
          telefono: '04167609045 / 04165763614',
        }),
      );
      expect(mockUserRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'u-e-1',
          email: 'extranjero@gmail.com',
          telefono: '04141773498',
        }),
      );
    });

    it('should roll back atomically in contact_update when an email collides with another user', async () => {
      const user1 = createMockUser({
        id: 'u-1',
        cedula: 'V-9331729',
        email: '9331729-santisimoemail@gmail.com',
        roles: ['user'],
      });
      const existingOwner = createMockUser({
        id: 'u-other',
        cedula: 'V-8888888',
        email: 'repetido@gmail.com',
        roles: ['user'],
      });

      (mockUserRepo.findOneBy as jest.Mock).mockImplementation(
        async (where: { cedula?: string; email?: string }) => {
          if (where.cedula === 'V-9331729') return user1;
          if (where.email === 'repetido@gmail.com') return existingOwner;
          return null;
        },
      );

      const file = createExcelFileBuffer([
        ['Nac Titular', 'Cédula Títular (*)', 'CORREO', 'NUMERO TELEFONO '],
        ['VENEZOLANO', 9331729, 'repetido@gmail.com', '0424-7313465'],
      ]);

      const result = await service.uploadFile(
        file,
        { cedula: 1, email: 2, telefono: 3 },
        undefined,
        { uploadMode: 'contact_update' },
      );

      expect(result.success).toBe(false);
      expect(result.updated).toBe(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].field).toBe('email');
    });
  });
});
