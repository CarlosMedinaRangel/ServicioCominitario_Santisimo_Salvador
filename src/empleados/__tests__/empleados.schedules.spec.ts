import { Repository } from 'typeorm';
import { EmpleadosService } from '../services/empleados.service';
import { Activity } from '../entities/activity.entity';
import { createMockActivity } from '../../../test/fixtures/activity.fixture';
import { MockType } from '../../../test/fixtures/user.fixture';
import { createEmpleadosServiceTestModule } from '../../../test/fixtures/empleados-service.factory';

describe('EmpleadosService - Activities (Slice 3A)', () => {
  let service: EmpleadosService;
  let mockActivityRepo: MockType<Repository<Activity>>;

  const MOCK_UUID = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(async () => {
    mockActivityRepo = {
      find: jest.fn(),
    };

    const module = await createEmpleadosServiceTestModule({
      activityRepo: mockActivityRepo,
    });
    service = module.service;
  });

  it('should return activities ordered by timestamp DESC', async () => {
    const mockActivities = [
      createMockActivity({ employeeId: MOCK_UUID, tipo: 'Constancia Generada' }),
    ];
    (mockActivityRepo.find as jest.Mock).mockResolvedValue(mockActivities);

    const result = await service.findActivities(MOCK_UUID);

    expect(mockActivityRepo.find).toHaveBeenCalledWith({
      where: { employeeId: MOCK_UUID },
      order: { timestamp: 'DESC' },
    });
    expect(result).toBe(mockActivities);
  });
});
