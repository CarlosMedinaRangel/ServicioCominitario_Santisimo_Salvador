import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { User } from '../entities/auth.entity';
import { ValidRoles } from '../interfaces/valid-roles';

/**
 * Custom TypeORM repository for User governance and auth queries (D-29).
 */
@Injectable()
export class UserRepository extends Repository<User> {
  constructor(private readonly dataSource: DataSource) {
    super(User, dataSource.createEntityManager());
  }

  /**
   * Lists users with optional filter for pending accounts lacking an Employee record.
   */
  async findUsersForGovernance(hasEmployee?: boolean): Promise<User[]> {
    const qb = this.createQueryBuilder('user')
      .leftJoinAndSelect('user.employee', 'employee')
      .where('NOT (:superRole = ANY(user.roles))', {
        superRole: ValidRoles.superUser,
      });

    if (hasEmployee === false) {
      qb.andWhere('employee.userId IS NULL');
    } else if (hasEmployee === true) {
      qb.andWhere('employee.userId IS NOT NULL');
    }

    return qb.orderBy('user.fullName', 'ASC').getMany();
  }
}
