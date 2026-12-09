import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ConstanciaService } from '../services/constancia.service';
import { InstitutionSettingsService } from '../../institution-settings/institution-settings.service';
import { CANONICAL_INSTITUTION_SETTINGS } from '../../institution-settings/data/institution-settings.canonical';
import { Employee } from '../entities/employee.entity';
import { User } from '../../auth/entities/auth.entity';
import { PrinterService } from '../../printer/printer.service';
import { DocumentsService } from '../../documents/documents.service';
import { CryptoService } from '../../crypto/crypto.service';
import { ActivityService } from '../activity-service/activity-service.service';
import { DocumentStatus, DocumentType, RecipientType } from '../../documents/entities/document-verification.entity';
import { createMockEmployee } from '../../../test/fixtures/employee.fixture';
import { createMockUser, MockType } from '../../../test/fixtures/user.fixture';
import { createMockDocumentVerification } from '../../../test/fixtures/document.fixture';
import { createEmpleadosServiceTestModule } from '../../../test/fixtures/empleados-service.factory';

describe('EmpleadosService - Constancias & Cryptographic QR PDF (Test 11 & 12)', () => {
  let service: ConstanciaService;
  let mockEmployeeRepo: MockType<Repository<Employee>>;
  let mockUserRepo: MockType<Repository<User>>;
  let mockPrinterService: MockType<PrinterService>;
  let mockDocumentsService: MockType<DocumentsService>;
  let mockActivityService: MockType<ActivityService>;
  let mockCryptoService: MockType<CryptoService>;

  const MOCK_UUID = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(async () => {
    mockEmployeeRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
    };

    mockPrinterService = {
      createPdf: jest.fn().mockResolvedValue(Buffer.from('MOCK_PDF_BUFFER')),
    };

    mockDocumentsService = {
      issueDocument: jest.fn().mockResolvedValue({
        record: createMockDocumentVerification({
          id: 'doc-uuid-123',
          documentType: DocumentType.CONSTANCIA_TRABAJO,
          recipientType: RecipientType.EMPLOYEE,
          recipientId: MOCK_UUID,
          recipientIdentifier: 'V-18765432',
          recipientName: 'Mario Silva',
          status: DocumentStatus.VALID,
        }),
        verificationCode: 'SS-DOC:v1:mock.token',
        qrDataUrl: 'data:image/png;base64,mockQr',
      }),
      findValidByRecipientAndPeriod: jest.fn().mockResolvedValue(null),
      getQrDataUrl: jest.fn().mockResolvedValue('data:image/png;base64,mockQr'),
    };

    mockCryptoService = {
      encryptPayload: jest.fn().mockReturnValue('SS-EDID:v1:mock'),
      decryptPayload: jest.fn().mockReturnValue({
        uuid: 'doc-uuid-123',
        issuedAt: new Date().toISOString(),
      }),
    };

    mockActivityService = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    const module = await createEmpleadosServiceTestModule({
      employeeRepo: mockEmployeeRepo,
      printerService: mockPrinterService,
      documentsService: mockDocumentsService,
      cryptoService: mockCryptoService,
      activityService: mockActivityService,
    });
    service = module.constanciaService;
    mockUserRepo = module.mocks.userRepo;
  });

  it('should issue cryptographic seal with DocumentsService, generate PDF and log activity', async () => {
    const mockEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente Titular',
      hours_per_day: 8,
      work_schedule: 'Lunes a Viernes 7:00am - 1:00pm',
      start_date: new Date('2020-01-15'),
      user: createMockUser({
        id: MOCK_UUID,
        cedula: 'V-18765432',
        fullName: 'Mario Silva',
      }),
    });

    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(mockEmployee);

    const pdf = await service.ConstanciaEmpleadoByID(MOCK_UUID);

    expect(mockDocumentsService.issueDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: DocumentType.CONSTANCIA_TRABAJO,
        recipientType: RecipientType.EMPLOYEE,
        recipientId: MOCK_UUID,
        recipientIdentifier: 'V-18765432',
        recipientName: 'Mario Silva',
        issuedByName:
          'Prof. Sussy Margarita Morales (Directora) / Lcdo. Ronald Medina (Rector Administrativo)',
      }),
    );

    expect(mockPrinterService.createPdf).toHaveBeenCalled();
    expect(mockActivityService.log).toHaveBeenCalledWith(
      MOCK_UUID,
      expect.objectContaining({
        tipo: 'Constancia Generada',
        descripcion: 'Constancia de trabajo',
      }),
    );

    expect(pdf).toBeDefined();
    expect(Buffer.isBuffer(pdf)).toBe(true);
  });

  it('should reuse existing valid document when one already exists for the recipient and period', async () => {
    const mockEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente Titular',
      hours_per_day: 8,
      work_schedule: 'Lunes a Viernes 7:00am - 1:00pm',
      start_date: new Date('2020-01-15'),
      user: createMockUser({
        id: MOCK_UUID,
        cedula: 'V-18765432',
        fullName: 'Mario Silva',
      }),
    });

    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(mockEmployee);
    (mockDocumentsService.findValidByRecipientAndPeriod as jest.Mock).mockResolvedValue(
      createMockDocumentVerification({
        id: 'existing-doc-uuid',
        documentType: DocumentType.CONSTANCIA_TRABAJO,
        recipientId: MOCK_UUID,
        recipientIdentifier: 'V-18765432',
        recipientName: 'Mario Silva',
        status: DocumentStatus.VALID,
        verificationCode: 'SS-DOC:v1:existing.code',
      }),
    );

    const pdf = await service.ConstanciaEmpleadoByID(MOCK_UUID, {
      month: '2026-10',
    });

    // Should NOT issue a new document
    expect(mockDocumentsService.issueDocument).not.toHaveBeenCalled();
    // Should reuse existing QR
    expect(mockDocumentsService.getQrDataUrl).toHaveBeenCalledWith('SS-DOC:v1:existing.code');
    expect(mockPrinterService.createPdf).toHaveBeenCalled();
    expect(pdf).toBeDefined();
  });

  it('should automatically resolve Directora and Rector Administrativo when no manual signer is provided', async () => {
    const mockEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente Titular',
      user: createMockUser({
        id: MOCK_UUID,
        cedula: 'V-18765432',
        fullName: 'Mario Silva',
      }),
    });

    const directora = createMockEmployee({
      userId: 'a0000000-0000-4000-8000-000000000006',
      position: 'Directora',
      user: createMockUser({
        id: 'a0000000-0000-4000-8000-000000000006',
        fullName: 'Prof. Sussy Margarita Morales',
      }),
    });

    const rector = createMockEmployee({
      userId: 'a0000000-0000-4000-8000-000000000007',
      position: 'Rector Administrativo',
      user: createMockUser({
        id: 'a0000000-0000-4000-8000-000000000007',
        fullName: 'Lcdo. Ronald Medina',
      }),
    });

    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(mockEmployee);
    (mockEmployeeRepo.find as jest.Mock).mockResolvedValue([directora, rector]);

    await service.ConstanciaEmpleadoByID(MOCK_UUID);

    expect(mockDocumentsService.issueDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        issuedByName: 'Prof. Sussy Margarita Morales (Directora) / Lcdo. Ronald Medina (Rector Administrativo)',
      }),
    );
  });

  it('should record the authenticated issuer as issuedByUserId/issuedByName while keeping institutional signatories', async () => {
    const mockEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente Titular',
      user: createMockUser({
        id: MOCK_UUID,
        cedula: 'V-18765432',
        fullName: 'Mario Silva',
      }),
    });

    const issuerUser = createMockUser({
      id: 'admin-emitter-uuid',
      fullName: 'Administrador del Sistema',
      roles: ['admin'],
    });

    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(mockEmployee);
    (mockEmployeeRepo.find as jest.Mock).mockResolvedValue([]);

    await service.ConstanciaEmpleadoByID(MOCK_UUID, {
      issuedByUser: issuerUser,
    });

    expect(mockDocumentsService.issueDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        issuedByUserId: 'admin-emitter-uuid',
        issuedByName: 'Administrador del Sistema',
        metadata: expect.objectContaining({
          firmantes: [
            'Prof. Sussy Margarita Morales (Directora)',
            'Lcdo. Ronald Medina (Rector Administrativo)',
          ],
        }),
      }),
    );
  });

  it('should always generate standard Constancia de Trabajo even when month param is passed for future compatibility', async () => {
    const mockEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente Titular',
      user: createMockUser({
        id: MOCK_UUID,
        cedula: 'V-18765432',
        fullName: 'Mario Silva',
      }),
    });

    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(mockEmployee);
    (mockEmployeeRepo.find as jest.Mock).mockResolvedValue([]);

    await service.ConstanciaEmpleadoByID(MOCK_UUID, {
      documentType: DocumentType.CONSTANCIA_TRABAJO,
      month: '2026-11-28',
    });

    expect(mockDocumentsService.findValidByRecipientAndPeriod).toHaveBeenCalledWith(
      MOCK_UUID,
      DocumentType.CONSTANCIA_TRABAJO,
      'period-active-id',
    );
    expect(mockDocumentsService.issueDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: DocumentType.CONSTANCIA_TRABAJO,
        metadata: expect.objectContaining({
          mes: null,
        }),
      }),
    );
    expect(mockPrinterService.createPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.arrayContaining([
          expect.objectContaining({ text: 'CONSTANCIA DE TRABAJO' }),
        ]),
      }),
    );
  });

  it('should throw BadRequestException when RECIBO_PAGO is requested without a valid YYYY-MM month', async () => {
    const mockEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente Titular',
      user: createMockUser({
        id: MOCK_UUID,
        cedula: 'V-18765432',
        fullName: 'Mario Silva',
      }),
    });

    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(mockEmployee);

    await expect(
      service.ConstanciaEmpleadoByID(MOCK_UUID, {
        documentType: DocumentType.RECIBO_PAGO,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should issue RECIBO_PAGO with PayrollSnapshot deductions and freeze mes/desgloseSalarial', async () => {
    const receiptModule = await createEmpleadosServiceTestModule({
      employeeRepo: mockEmployeeRepo,
      printerService: mockPrinterService,
      documentsService: mockDocumentsService,
      cryptoService: mockCryptoService,
      activityService: mockActivityService,
      payrollSnapshotRepository: {
        findWithFinancialsByEmployee: jest.fn().mockResolvedValue([
          {
            periodYear: 2026,
            periodMonth: 11,
            baseSalarySchool: 450.7,
            baseSalarySystem: 450.7,
            primaAntiguedadSchool: 135.21,
            primaEjercicioDocenteSchool: 45.07,
            primaGeograficaSchool: 0,
            primaAsistencialSchool: 17.5,
            primaEspecializacionSchool: 0,
            primaMaestriaSchool: 0,
            primaDoctoradoSchool: 0,
            primaHijosSchool: 0,
            primaDirectivoSchool: 0,
            primaCoordinadorSchool: 0,
            primaSecretariaSchool: 0,
            primaObreroSchool: 0,
            primaVigilanteSchool: 0,
            grossTotalSchool: 648.48,
            grossTotalSystem: 648.48,
            deductionSso: 25.94,
            deductionRpe: 3.24,
            deductionFaov: 6.48,
            netTotalSchool: 612.82,
          },
        ]),
      },
    });

    const mockEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente Titular',
      user: createMockUser({
        id: MOCK_UUID,
        cedula: 'V-18765432',
        fullName: 'Mario Silva',
      }),
    });
    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(mockEmployee);

    await receiptModule.constanciaService.ConstanciaEmpleadoByID(MOCK_UUID, {
      documentType: DocumentType.RECIBO_PAGO,
      month: '2026-11',
    });

    expect(mockDocumentsService.findValidByRecipientAndPeriod).toHaveBeenCalledWith(
      MOCK_UUID,
      DocumentType.RECIBO_PAGO,
      '2026-11',
    );
    expect(mockDocumentsService.issueDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        documentType: DocumentType.RECIBO_PAGO,
        metadata: expect.objectContaining({
          mes: '2026-11',
          desgloseSalarial: expect.objectContaining({
            total: 648.48,
            netTotal: 612.82,
            deductions: expect.arrayContaining([
              { label: 'SSO', amount: 25.94 },
              { label: 'RPE', amount: 3.24 },
              { label: 'FAOV', amount: 6.48 },
            ]),
          }),
        }),
      }),
    );
    expect(mockPrinterService.createPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.arrayContaining([
          expect.objectContaining({ text: 'RECIBO DE PAGO' }),
        ]),
      }),
    );
  });

  it('should find employee when queried by E- prefixed foreign cedula without forcing V', async () => {
    const foreignUser = createMockUser({
      id: MOCK_UUID,
      cedula: 'E-81234567',
      fullName: 'Ana Foreign',
    });
    const foreignEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente de Inglés',
      user: foreignUser,
    });

    (mockUserRepo.findOneBy as jest.Mock).mockResolvedValueOnce(foreignUser);
    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValueOnce(foreignEmployee);

    const pdf = await service.ConstanciaEmpleadoByID('e-81234567');

    expect(pdf).toEqual(Buffer.from('MOCK_PDF_BUFFER'));
    expect(mockUserRepo.findOneBy).toHaveBeenCalledWith({
      cedula: 'E81234567',
    });
    expect(mockUserRepo.findOneBy).not.toHaveBeenCalledWith({
      cedula: 'V81234567',
    });
    expect(mockEmployeeRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: MOCK_UUID },
      }),
    );
  });

  it('should never render "null" text in constancia PDF when hours and work_schedule are null', async () => {
    const employeeWithoutHours = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente',
      hours_per_day: null,
      weeklyHours: null,
      work_schedule: null,
      user: createMockUser({
        id: MOCK_UUID,
        cedula: 'E-647547',
        fullName: 'Employee2-Edit',
      }),
    });

    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValueOnce(
      employeeWithoutHours,
    );

    await service.ConstanciaEmpleadoByID(MOCK_UUID);

    expect(mockPrinterService.createPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.arrayContaining([
          expect.objectContaining({
            text: expect.not.stringContaining('null'),
          }),
        ]),
      }),
    );
  });

  it('should resolve signatories and institution name from InstitutionSettingsService when configured', async () => {
    const module = await createEmpleadosServiceTestModule({
      employeeRepo: mockEmployeeRepo,
      printerService: mockPrinterService,
      documentsService: mockDocumentsService,
      cryptoService: mockCryptoService,
      activityService: mockActivityService,
      institutionSettingsService: {
        getSettingsOptional: jest.fn().mockResolvedValue({
          ...CANONICAL_INSTITUTION_SETTINGS,
          signer1Prefix: 'MSc.',
          signer1: {
            userId: 'a0000000-0000-4000-8000-000000000006',
            fullName: 'Carmen Tivisare Labrador Prada',
            cedula: 'V-5448720',
            position: 'Directora',
          },
          signer2Prefix: 'MSc. Pbro.',
          signer2: {
            userId: 'a0000000-0000-4000-8000-000000000007',
            fullName: 'Gustavo A. Roa Ramírez',
            cedula: 'V-13587900',
            position: 'Rector Administrativo',
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      },
    });
    const wiredService = module.constanciaService;

    const mockEmployee = createMockEmployee({
      userId: MOCK_UUID,
      position: 'Docente',
      user: createMockUser({ id: MOCK_UUID, fullName: 'Mario Silva' }),
    });
    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValueOnce(mockEmployee);

    await wiredService.ConstanciaEmpleadoByID(MOCK_UUID);

    expect(mockDocumentsService.issueDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          empresa: CANONICAL_INSTITUTION_SETTINGS.institutionName,
          firmantes: [
            'MSc. Carmen Tivisare Labrador Prada (Directora)',
            'MSc. Pbro. Gustavo A. Roa Ramírez (Rector Administrativo)',
          ],
        }),
      }),
    );
  });
});
