import { UserRole } from '../../../common/enums/user-role.enum.js';

export class User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}
