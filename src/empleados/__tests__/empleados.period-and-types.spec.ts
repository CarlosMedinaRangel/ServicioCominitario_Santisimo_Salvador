import { BadRequestException } from '@nestjs/common';
import { EmployeeType } from '../entities/employee-period-assignment.entity';
import { CreateEmpleadoDto } from '../dto/create-empleado.dto';
import { createValidDto } from '../../../test/fixtures/dto-factory.helper';
import { createMockUser } from '../../../test/fixtures/user.fixture';
import { createEmpleadosServiceTestModule } from '../../../test/fixtures/empleados-service.factory';

describe('EmpleadosService - EmployeeType & Period Assignment Rules', () => {
  const MOCK_USER_ID = '550e8400-e29b-41d4-a716-446655440000';

  it('should reject assigning teaching schedules to OBRERO employees on create', async () => {
    const { service, mocks } = await createEmpleadosServiceTestModule();
    (mocks.userRepo.findOneBy as jest.Mock).mockResolvedValue(
      createMockUser({ id: MOCK_USER_ID }),
    );

    const dto = createValidDto(CreateEmpleadoDto, {
      userId: MOCK_USER_ID,
      employeeType: EmployeeType.OBRERO,
      position: 'Personal de Mantenimiento',
      start_date: '2025-09-01',
      work_time: '07:00',
      hours_per_day: 8,
      work_schedule: 'Lunes a Viernes, 7am - 3pm',
      schedules: [
        {
          nombre: 'Matemáticas',
          aula: 'Aula 101',
          horaInicio: '08:00',
          horaFin: '10:00',
          dias: ['Lunes'],
          icono: 'book',
        },
      ],
    });

    await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    await expect(service.create(dto)).rejects.toThrow(
      'Solo el personal DOCENTE puede tener materias y horarios asignados.',
    );
  });

  it('should allow creating ADMINISTRATIVO employee without schedules', async () => {
    const { service, mocks } = await createEmpleadosServiceTestModule();
    (mocks.userRepo.findOneBy as jest.Mock).mockResolvedValue(
      createMockUser({ id: MOCK_USER_ID }),
    );

    const dto = createValidDto(CreateEmpleadoDto, {
      userId: MOCK_USER_ID,
      employeeType: EmployeeType.ADMINISTRATIVO,
      position: 'Secretaria Académica',
      start_date: '2025-09-01',
      work_time: '08:00',
      hours_per_day: 8,
      work_schedule: 'Lunes a Viernes, 8am - 4pm',
    });

    const created = await service.create(dto);
    expect(mocks.assignmentRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeId: MOCK_USER_ID,
        employeeType: EmployeeType.ADMINISTRATIVO,
        position: 'Secretaria Académica',
      }),
    );
    expect(created).toBeDefined();
  });
});
