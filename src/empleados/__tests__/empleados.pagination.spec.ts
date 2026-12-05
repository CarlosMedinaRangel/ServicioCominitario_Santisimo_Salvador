import { Repository } from 'typeorm';
import { EmpleadosService } from '../services/empleados.service';
import { Employee } from '../entities/employee.entity';
import { User } from '../../auth/entities/auth.entity';
import { createMockEmployee } from '../../../test/fixtures/employee.fixture';
import { createMockUser, MockType } from '../../../test/fixtures/user.fixture';
import { createEmpleadosServiceTestModule } from '../../../test/fixtures/empleados-service.factory';

describe('EmpleadosService - Pagination & Counts', () => {
  let service: EmpleadosService;
  let mockEmployeeRepo: MockType<Repository<Employee>>;
  let mockUserRepo: MockType<Repository<User>>;
  let mockQb: Record<string, jest.Mock>;

  beforeEach(async () => {
    mockQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
      getMany: jest.fn(),
    };

    mockEmployeeRepo = {
      find: jest.fn(),
      findAndCount: jest.fn(),
      count: jest.fn(),
      createQueryBuilder: jest.fn(() => mockQb),
    };

    mockUserRepo = {
      findOneBy: jest.fn(),
    };

    const module = await createEmpleadosServiceTestModule({
      employeeRepo: mockEmployeeRepo,
      userRepo: mockUserRepo,
    });
    service = module.service;
  });

  describe('findAll - Paginated Mode', () => {
    it('should return paginated structure with default page=1 and limit=20', async () => {
      const mockList = [
        createMockEmployee({ user: createMockUser({ isActive: true }) }),
      ];

      mockQb.getManyAndCount.mockResolvedValue([mockList, 35]);

      const result = (await service.findAll(undefined, 1, 20)) as {
        data: Array<{ userId: string }>;
        total: number;
        page: number;
        totalPages: number;
      };

      expect(mockQb.andWhere).toHaveBeenCalledWith(
        'user.isActive = :isActive',
        { isActive: true },
      );
      expect(mockQb.skip).toHaveBeenCalledWith(0);
      expect(mockQb.take).toHaveBeenCalledWith(20);

      expect(result.total).toBe(35);
      expect(result.page).toBe(1);
      expect(result.totalPages).toBe(2);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].userId).toBe(mockList[0].userId);
    });

    it('should calculate skip and take correctly for page 3 with limit 10', async () => {
      const mockList = [
        createMockEmployee({ user: createMockUser({ isActive: true }) }),
      ];

      mockQb.getManyAndCount.mockResolvedValue([mockList, 25]);

      const result = (await service.findAll('all', 3, 10)) as {
        data: Array<{ userId: string }>;
        total: number;
        page: number;
        totalPages: number;
      };

      expect(mockQb.skip).toHaveBeenCalledWith(20);
      expect(mockQb.take).toHaveBeenCalledWith(10);

      expect(result.total).toBe(25);
      expect(result.page).toBe(3);
      expect(result.totalPages).toBe(3);
      expect(result.data).toHaveLength(1);
    });

    it('should filter by inactive employees when status="inactive"', async () => {
      const mockList = [
        createMockEmployee({ user: createMockUser({ isActive: false }) }),
      ];

      mockQb.getManyAndCount.mockResolvedValue([mockList, 8]);

      const result = (await service.findAll('inactive', 1, 10)) as {
        data: Array<{ userId: string }>;
        total: number;
        page: number;
        totalPages: number;
      };

      expect(mockQb.andWhere).toHaveBeenCalledWith(
        'user.isActive = :isActive',
        { isActive: false },
      );
      expect(mockQb.skip).toHaveBeenCalledWith(0);
      expect(mockQb.take).toHaveBeenCalledWith(10);

      expect(result.total).toBe(8);
      expect(result.totalPages).toBe(1);
    });
  });

  describe('findAll - Legacy Mode (Backwards Compatibility)', () => {
    it('should return a flat array when page is undefined or null', async () => {
      const mockList = [
        createMockEmployee({ user: createMockUser({ isActive: true }) }),
      ];

      mockQb.getMany.mockResolvedValue(mockList);

      const result = await service.findAll();

      expect(mockQb.andWhere).toHaveBeenCalledWith(
        'user.isActive = :isActive',
        { isActive: true },
      );
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1);
    });
  });

  describe('getCounts', () => {
    it('should return total, active, and inactive employee counts', async () => {
      (mockEmployeeRepo.count as jest.Mock).mockImplementation((opts?: any) => {
        if (!opts) return Promise.resolve(50);
        if (opts.where?.user?.isActive === true) return Promise.resolve(42);
        if (opts.where?.user?.isActive === false) return Promise.resolve(8);
        return Promise.resolve(0);
      });

      const counts = await service.getCounts();

      expect(counts).toEqual({
        total: 50,
        active: 42,
        inactive: 8,
      });
    });
  });
});
